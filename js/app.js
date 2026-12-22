import { CATEGORIES, FILTERS } from './filters.js';
import { Renderer } from './renderer.js';
import { compose, dateText, FRAMES, RATIOS, STAMP_SCALE } from './compose.js';

const $ = id => document.getElementById(id);
const app = $('app');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const ICONS = {
  film: '<path d="M5 6h8v14H5zM7 6V3h4v3M13 9h7v9h-7M16 9v2M19 9v2M16 16v2M19 16v2"/>',
  korea: '<path d="M2 11c3 0 6-2 7-5h6c1 3 4 5 7 5M4.500 10.500V20M19.500 10.500V20M3 20h18M9 20v-6h6v6M12 14v6M5 13h14"/>',
  japan: '<path d="M2 5c6 1.500 14 1.500 20 0M4 10h16M7 6v15M17 6v15M12 6.200V10"/>',
  vintage: '<rect x="3" y="4" width="18" height="17" rx="2"/><circle cx="12" cy="11" r="4"/><path d="M3 17h18M17.500 7h.1M7 19h10"/>',
  adjust: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
};
const FRAME_ICONS = {
  none: '<rect x="4" y="4" width="16" height="16"/>',
  polaroid: '<rect x="4" y="3" width="16" height="18"/><rect x="7" y="6" width="10" height="9"/>',
  strip: '<rect x="7" y="2" width="10" height="20"/><path d="M7 7h10M7 12h10M7 17h10"/>',
  grid: '<rect x="4" y="4" width="16" height="16"/><path d="M12 4v16M4 12h16"/>',
};
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;

// ---------- Cài đặt, nhớ giữa các lần mở ----------
const KEY = 'may-film';
const DEFAULTS = {
  filter: 'portra', tab: 'film', ratio: '3:4', timer: 0, frame: 'none', date: false,
  facing: 'user', strength: 85, smoothing: 30, grain: 40,
};
const state = { ...DEFAULTS };
try {
  const saved = JSON.parse(localStorage.getItem(KEY)) || {};
  for (const k in DEFAULTS) if (typeof saved[k] === typeof DEFAULTS[k]) state[k] = saved[k];
} catch { /* dữ liệu hỏng thì dùng mặc định */ }
if (state.filter && !FILTERS.has(state.filter)) state.filter = DEFAULTS.filter;
if (!CATEGORIES.some(c => c.id === state.tab)) state.tab = 'film';
if (!RATIOS[state.ratio]) state.ratio = '3:4';
if (!FRAMES[state.frame]) state.frame = 'none';
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* chế độ riêng tư */ } };

let adjusting = false, comparing = false, busy = false, cancelled = false;
let ratioBefore = null;
let shots = [];        // ảnh đang xem lại: { src, w, h, mirror, date }
let stream = null, cameraRequest = 0;
const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true });
video.setAttribute('playsinline', '');

let live, work;
try {
  live = new Renderer($('live'));
  work = new Renderer();
} catch (e) {
  console.error(e);
}

const reviewing = () => app.dataset.mode === 'review';
const ratioOf = () => FRAMES[state.frame].ratio || RATIOS[state.ratio];
const look = () => ({
  filter: comparing ? null : FILTERS.get(state.filter) || null,
  strength: state.strength / 100,
  smoothing: comparing ? 0 : state.smoothing / 100,
  grain: comparing ? 0 : state.grain / 100,
});

let toastTimer;
function toast(text, ms = 2200) {
  $('toast').textContent = text;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), ms);
}

// ---------- Camera ----------
function notice(text, button) {
  $('notice').hidden = !text;
  $('noticeText').textContent = text || '';
  $('noticeBtn').hidden = !button;
}

function stopCamera() {
  cameraRequest++;
  stream?.getTracks().forEach(t => t.stop());
  stream = null;
  video.srcObject = null;
}

async function startCamera() {
  if (!live) return;
  stopCamera();
  const id = cameraRequest;
  if (!navigator.mediaDevices?.getUserMedia) {
    notice('Trình duyệt này không mở được camera. Hãy mở bằng Safari, hoặc bấm "Ảnh có sẵn".');
    return;
  }
  try {
    const s = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: state.facing }, width: { ideal: 1920 }, height: { ideal: 1440 } },
    });
    if (id !== cameraRequest) { s.getTracks().forEach(t => t.stop()); return; }
    stream = s;
    s.getVideoTracks()[0].addEventListener('ended', () => {
      if (stream === s && !reviewing()) notice('Camera đã tạm dừng.', true);
    });
    video.srcObject = s;
    await video.play();
    if (id === cameraRequest) notice('');
  } catch (e) {
    if (id !== cameraRequest) return;
    console.error(e);
    if (e.name === 'NotAllowedError') {
      notice('Chưa có quyền dùng camera. Bấm nút bên dưới và chọn "Cho phép". Nếu không thấy hỏi, vào Cài đặt > Safari > Camera.', true);
    } else {
      notice('Không mở được camera. Có thể ứng dụng khác đang dùng.', true);
    }
  }
}

// ---------- Khung ngắm ----------
function layoutView() {
  const box = $('finder').getBoundingClientRect(), view = $('view');
  const c = $('review'), r = reviewing() ? c.width / c.height : ratioOf();
  const gap = reviewing() ? 16 : 0;
  const w = Math.max(1, Math.min(box.width - gap, (box.height - gap) * r));
  view.style.width = `${w}px`;
  view.style.height = `${w / r}px`;
  $('stamp').style.fontSize = `${Math.min(w, w / r) * STAMP_SCALE}px`;
}

const thumbSource = document.createElement('canvas');
thumbSource.width = 136; thumbSource.height = 128;
let thumbsAt = 0;

function drawThumbs() {
  if (!work || adjusting) return;
  const s = reviewing() ? shots[0] : { src: video, w: video.videoWidth, h: video.videoHeight, mirror: state.facing === 'user' };
  if (!s?.w) return;
  thumbsAt = performance.now();
  const { width: tw, height: th } = thumbSource, k = Math.max(tw / s.w, th / s.h);
  thumbSource.getContext('2d').drawImage(s.src, (tw - s.w * k) / 2, (th - s.h * k) / 2, s.w * k, s.h * k);
  for (const b of $('strip').children) {
    const c = b.firstElementChild;
    if (work.render(thumbSource, tw, th, tw, th, { filter: FILTERS.get(b.dataset.id) || null, strength: 1, smoothing: 0, grain: 0 }, s.mirror)) {
      c.getContext('2d').drawImage(work.canvas, 0, 0);
    }
  }
}

function loop() {
  requestAnimationFrame(loop);
  if (reviewing() || !live || !video.videoWidth || video.readyState < 2) return;
  const r = ratioOf(), dpr = Math.min(devicePixelRatio || 1, 2);
  const w = Math.min(1080, Math.round($('view').clientWidth * dpr));
  if (w < 2) return;
  const h = Math.round(w / r);
  live.render(video, video.videoWidth, video.videoHeight, w, h, look(), state.facing === 'user');
  if (!busy && performance.now() - thumbsAt > 1500) drawThumbs();
}

// ---------- Chụp ----------
function grab() {
  const c = document.createElement('canvas');
  c.width = video.videoWidth; c.height = video.videoHeight;
  c.getContext('2d').drawImage(video, 0, 0);
  return { src: c, w: c.width, h: c.height, mirror: state.facing === 'user', date: new Date() };
}

async function countdown(seconds) {
  for (let n = seconds; n > 0 && !cancelled; n--) {
    $('count').textContent = n;
    $('count').hidden = false;
    for (let i = 0; i < 10 && !cancelled; i++) await sleep(100);
  }
  $('count').hidden = true;
}

async function shoot() {
  if (busy) { cancelled = true; return; }
  if (!stream || !video.videoWidth || !$('notice').hidden) { toast('Camera chưa sẵn sàng'); return; }
  busy = true; cancelled = false;
  $('shutter').classList.add('busy');
  $('shutter').setAttribute('aria-label', 'Dừng');
  lockControls();
  const total = FRAMES[state.frame].count, taken = [];
  try {
    while (taken.length < total && !cancelled) {
      if (total > 1) { $('shots').hidden = false; $('shots').textContent = `${taken.length + 1}/${total}`; }
      await countdown(state.timer || (total > 1 ? 3 : 0));
      if (cancelled || !stream) break;
      taken.push(grab());
      $('flash').classList.remove('go');
      void $('flash').offsetWidth;
      $('flash').classList.add('go');
      if (total > 1) await sleep(500);
    }
  } finally {
    busy = false;
    $('shots').hidden = true;
    $('shutter').classList.remove('busy');
    $('shutter').setAttribute('aria-label', 'Chụp');
    lockControls();
  }
  if (taken.length === total) openReview(taken);
}

// ---------- Ảnh có sẵn ----------
const MAX_IMPORT = 4096;
async function loadFile(file) {
  const img = new Image(), url = URL.createObjectURL(file);
  try {
    img.src = url;
    await img.decode();
    const k = Math.min(1, MAX_IMPORT / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return { src: c, w: c.width, h: c.height, mirror: false, date: new Date(file.lastModified || Date.now()) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function importFiles(files) {
  const need = FRAMES[state.frame].count;
  if (files.length < need) { toast(`Khung này cần chọn ${need} ảnh`, 3000); return; }
  toast('Đang mở ảnh…');
  try {
    const loaded = [];
    for (const f of files.slice(0, need)) loaded.push(await loadFile(f));
    // Ảnh ngang mở bằng khung ngang; quay lại camera thì trả về tỉ lệ cũ.
    if (need === 1 && loaded[0].w > loaded[0].h && RATIOS[state.ratio] < 1) {
      ratioBefore = state.ratio;
      state.ratio = '4:3';
    }
    openReview(loaded);
  } catch (e) {
    console.error(e);
    toast('Không mở được ảnh này');
  }
}

// ---------- Xem lại và lưu ----------
let exportJob = null, exportTimer, reviewQueued = false;

function exportOptions(maxSide) {
  return { frame: state.frame, ratio: RATIOS[state.ratio], date: state.date, maxSide };
}

function makeFile() {
  return new Promise((resolve, reject) => {
    const d = new Date(), n = v => String(v).padStart(2, '0');
    const name = `mayfilm-${d.getFullYear()}${n(d.getMonth() + 1)}${n(d.getDate())}-${n(d.getHours())}${n(d.getMinutes())}${n(d.getSeconds())}.jpg`;
    comparing = false;
    compose(work, shots, look(), exportOptions(4096)).toBlob(
      b => (b ? resolve(new File([b], name, { type: 'image/jpeg' })) : reject(new Error('toBlob'))), 'image/jpeg', 0.94);
  });
}

// Chuẩn bị file trước: iOS chỉ cho mở bảng chia sẻ ngay sau khi chạm.
function prepareExport() {
  clearTimeout(exportTimer);
  exportJob = null;
  exportTimer = setTimeout(() => startExport().promise.catch(() => {}), 500);
}
function startExport() {
  clearTimeout(exportTimer);
  if (!exportJob) {
    const job = exportJob = { file: null };
    job.promise = makeFile().then(f => (job.file = f));
    job.promise.catch(() => { if (exportJob === job) exportJob = null; });
  }
  return exportJob;
}

function drawReview() {
  if (reviewQueued) return;
  reviewQueued = true;
  requestAnimationFrame(() => {
    reviewQueued = false;
    if (!reviewing()) return;
    try {
      const c = compose(work, shots, look(), exportOptions(1280)), v = $('review');
      v.width = c.width; v.height = c.height;
      v.getContext('2d').drawImage(c, 0, 0);
      layoutView();
    } catch (e) {
      console.error(e);
      toast('Không xử lý được ảnh, hãy thử lại');
    }
  });
}

function openReview(list) {
  if (!work) return;
  shots = list;
  app.dataset.mode = 'review';
  $('live').hidden = true;
  $('review').hidden = false;
  stopCamera();
  notice('');
  refresh();
  drawThumbs();
}

function closeReview() {
  clearTimeout(exportTimer);
  exportJob = null;
  shots = [];
  comparing = false;
  if (ratioBefore) { state.ratio = ratioBefore; ratioBefore = null; }
  app.dataset.mode = 'live';
  $('live').hidden = false;
  $('review').hidden = true;
  refresh();
  startCamera();
}

async function save() {
  let file;
  try {
    const job = startExport();
    if (!job.file) toast('Đang tráng ảnh…');
    file = job.file || await job.promise;
  } catch (e) {
    console.error(e);
    toast('Không tạo được ảnh, hãy thử lại');
    return;
  }
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
    } catch (e) {
      if (e.name === 'NotAllowedError') toast('Ảnh đã xong, bấm "Lưu ảnh" lần nữa');
      else if (e.name !== 'AbortError') { console.error(e); toast('Không mở được bảng chia sẻ'); }
    }
    return;
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  toast('Đã tải ảnh xuống');
}

// ---------- Nút bấm ----------
function buildTabs() {
  $('tabs').innerHTML = [...CATEGORIES, { id: 'adjust', name: 'Chỉnh' }]
    .map(c => `<button type="button" data-id="${c.id}">${svg(ICONS[c.id])}<span>${c.name}</span></button>`).join('');
}

function buildStrip() {
  const cat = CATEGORIES.find(c => c.id === state.tab);
  $('strip').innerHTML = [{ id: '', name: 'Gốc' }, ...cat.filters]
    .map(f => `<button type="button" class="film" data-id="${f.id}"><canvas width="136" height="128"></canvas><span>${f.name}</span></button>`).join('');
  $('strip').scrollLeft = 0;
  drawThumbs();
}

function lockControls() {
  const multi = reviewing() && FRAMES[state.frame].count > 1;
  $('ratio').disabled = busy || !!FRAMES[state.frame].ratio;
  $('timer').disabled = busy || reviewing();
  $('frame').disabled = busy || multi;
  $('import').disabled = $('flip').disabled = busy;
}

function refresh() {
  const fr = FRAMES[state.frame];
  $('ratioV').textContent = Object.keys(RATIOS).find(k => RATIOS[k] === ratioOf());
  $('timerV').textContent = `${state.timer}s`;
  $('timer').classList.toggle('on', state.timer > 0);
  $('frameV').innerHTML = svg(FRAME_ICONS[state.frame]);
  $('frame').classList.toggle('on', state.frame !== 'none');
  $('frame').setAttribute('aria-label', `Khung: ${fr.name}`);
  $('date').classList.toggle('on', state.date);
  $('date').setAttribute('aria-pressed', state.date);
  $('stamp').hidden = !state.date || reviewing() || fr.count > 1;
  $('stamp').textContent = dateText(new Date());
  $('file').multiple = fr.count > 1;
  $('strip').hidden = adjusting;
  $('sliders').hidden = !adjusting;
  for (const b of $('tabs').children) b.setAttribute('aria-pressed', adjusting ? b.dataset.id === 'adjust' : b.dataset.id === state.tab);
  for (const b of $('strip').children) b.setAttribute('aria-pressed', b.dataset.id === state.filter);
  for (const k of ['strength', 'smoothing', 'grain']) {
    $(k).value = state[k];
    $(k).nextElementSibling.textContent = state[k];
  }
  lockControls();
  persist();
  if (reviewing()) { drawReview(); prepareExport(); } else layoutView();
}

// Cuộn phim: dải cũ trượt ra, dải mới trượt vào theo hướng của nút vừa bấm.
let ghost = null;
function windFilm(direction, change) {
  const drawer = $('drawer');
  ghost?.remove();
  ghost = null;
  if (!direction || matchMedia('(prefers-reduced-motion: reduce)').matches) { change(); return; }
  const old = adjusting ? $('sliders') : $('strip'), copy = old.cloneNode(true), scroll = old.scrollLeft;
  const canvases = old.querySelectorAll('canvas');
  copy.querySelectorAll('canvas').forEach((c, i) => c.getContext('2d').drawImage(canvases[i], 0, 0));
  for (const e of [copy, ...copy.querySelectorAll('[id]')]) e.removeAttribute('id');
  copy.classList.add('ghost');
  copy.setAttribute('aria-hidden', 'true');
  copy.inert = true;
  change();
  drawer.append(copy);
  copy.scrollLeft = scroll;
  ghost = copy;

  const w = drawer.clientWidth * direction;
  copy.animate([{ transform: 'none' }, { transform: `translateX(${-w}px)` }],
    { duration: 240, easing: 'cubic-bezier(.5, 0, .8, .6)', fill: 'forwards' })
    .finished.then(() => { copy.remove(); if (ghost === copy) ghost = null; }, () => {});
  const now = adjusting ? $('sliders') : $('strip'), items = [...now.children];
  if (direction < 0) items.reverse();
  items.forEach((el, i) => {
    for (const a of el.getAnimations()) a.cancel();
    el.animate([
      { transform: `translateX(${w}px)`, filter: 'blur(3px) brightness(1.8)' },
      { transform: `translateX(${-7 * direction}px)`, filter: 'none', offset: 0.78 },
      { transform: 'none', filter: 'none' },
    ], { duration: 460, delay: 170 + i * 35, easing: 'cubic-bezier(.2, .7, .3, 1)', fill: 'backwards' });
  });
}

const next = (list, v) => list[(list.indexOf(v) + 1) % list.length];

$('tabs').addEventListener('click', e => {
  const id = e.target.closest('button')?.dataset.id;
  if (!id) return;
  const order = [...$('tabs').children].map(b => b.dataset.id);
  const from = order.indexOf(adjusting ? 'adjust' : state.tab), to = order.indexOf(id);
  windFilm(Math.sign(to - from), () => {
    if (to === from) return;
    adjusting = id === 'adjust';
    if (!adjusting) { state.tab = id; buildStrip(); }
    refresh();
  });
});
$('strip').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  state.filter = b.dataset.id;
  b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  refresh();
});
for (const k of ['strength', 'smoothing', 'grain']) {
  $(k).addEventListener('input', () => { state[k] = +$(k).value; refresh(); });
}
$('ratio').addEventListener('click', () => { ratioBefore = null; state.ratio = next(Object.keys(RATIOS), state.ratio); refresh(); });
$('timer').addEventListener('click', () => { state.timer = next([0, 3, 10], state.timer); refresh(); });
$('date').addEventListener('click', () => { state.date = !state.date; refresh(); });
$('frame').addEventListener('click', () => {
  // Đang xem một ảnh thì chỉ đổi giữa các khung một ảnh.
  const options = Object.keys(FRAMES).filter(k => !reviewing() || FRAMES[k].count === shots.length);
  state.frame = next(options, state.frame);
  refresh();
  toast(FRAMES[state.frame].name + (FRAMES[state.frame].count > 1 ? ': tự chụp 4 kiểu' : ''));
});
$('flip').addEventListener('click', () => {
  state.facing = state.facing === 'user' ? 'environment' : 'user';
  refresh();
  startCamera();
});
$('shutter').addEventListener('click', shoot);
$('import').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', () => {
  const files = [...$('file').files];
  $('file').value = '';
  if (files.length) importFiles(files);
});
$('retake').addEventListener('click', closeReview);
$('save').addEventListener('click', save);
$('noticeBtn').addEventListener('click', startCamera);

const compare = on => {
  if (comparing === on) return;
  comparing = on;
  if (reviewing()) drawReview();
};
$('view').addEventListener('pointerdown', () => compare(true));
for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) $('view').addEventListener(ev, () => compare(false));
document.addEventListener('contextmenu', e => e.preventDefault());

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { cancelled = true; if (!reviewing()) stopCamera(); } else if (!reviewing()) startCamera();
});
new ResizeObserver(layoutView).observe($('finder'));

// ---------- Khởi động ----------
buildTabs();
buildStrip();
refresh();
document.fonts?.load('700 20px DSEG').catch(() => {});
if (live && work) {
  startCamera();
  loop();
} else {
  notice('Máy này chưa hỗ trợ xử lý filter. Hãy cập nhật iOS lên bản mới hơn (từ iOS 15).');
}
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(console.error);
