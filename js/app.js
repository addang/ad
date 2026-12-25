import { FILTERS } from './filters.js';
import { groups, importPack, loadGroup, need, openPacks } from './packs.js';
import { Renderer } from './renderer.js';
import { compose, dateText, RATIOS, STAMP_SCALE } from './compose.js';
import { LENSES } from './lenses.js';
import * as store from './store.js';
import { latestSession, renderGallery } from './gallery.js';
import { createCull } from './cull.js';
import { askInstall, isApple, standalone } from './install.js';
import { playShutter } from './sound.js';

const $ = id => document.getElementById(id);
const app = $('app');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const LENS_ICON = '<circle cx="12" cy="12" r="9"/><path d="M7.500 11a5 5 0 0 1 3.500-3.500"/>';
const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;

// ---------- Cài đặt, nhớ giữa các lần mở ----------
const KEY = 'may-film';
const DEFAULTS = {
  filter: '', tab: '', ratio: '3:4', timer: 0, lens: 'none', date: false,
  facing: 'user', strength: 100, smoothing: 30, grain: 40,
};
// Mỗi kính lọc nhớ mức kéo riêng.
for (const l of LENSES) if (l.level) DEFAULTS[`lens-${l.id}`] = l.level;
const state = { ...DEFAULTS };
try {
  const saved = JSON.parse(localStorage.getItem(KEY)) || {};
  for (const k in DEFAULTS) if (typeof saved[k] === typeof DEFAULTS[k]) state[k] = saved[k];
} catch { /* dữ liệu hỏng thì dùng mặc định */ }
if (!RATIOS[state.ratio]) state.ratio = '3:4';
if (!LENSES.some(l => l.id === state.lens)) state.lens = 'none';
// Các thông số đi theo từng tấm ảnh, để sửa ảnh cũ không làm đổi cài đặt của camera.
const PHOTO_KEYS = ['filter', 'strength', 'smoothing', 'grain', 'ratio', 'date', 'lens', ...LENSES.filter(l => l.level).map(l => `lens-${l.id}`)];
const pick = s => Object.fromEntries(PHOTO_KEYS.map(k => [k, s[k]]));
let cameraState = null; // cài đặt camera, cất tạm trong lúc xem ảnh
// Chưa đọc xong danh sách filter thì chưa ghi, kẻo mất filter đang chọn từ lần trước.
const persist = () => { if (!cameraState && packsReady) try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* chế độ riêng tư */ } };

let packsReady = false;
let panel = 'strip'; // 'strip' | 'adjust' | 'lens'
let asked = false; // đã qua hộp thoại thêm vào màn hình chính
let comparing = false, busy = false, cancelled = false;
let shot = null;       // ảnh đang xem: { src, w, h, mirror, date, photo }
let stream = null, cameraRequest = 0;
const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true });
video.setAttribute('playsinline', '');

const cramped = matchMedia('(orientation: landscape) and (max-height: 560px)');
let live, work;
try {
  live = new Renderer($('live'));
  work = new Renderer();
} catch (e) {
  console.error(e);
}

const reviewing = () => app.dataset.mode === 'review';
const lookOf = s => ({
  filter: FILTERS.get(s.filter) || null,
  strength: s.strength / 100,
  smoothing: s.smoothing / 100,
  grain: s.grain / 100,
  lens: s.lens,
  lensLevel: (s[`lens-${s.lens}`] || 0) / 100,
});
const PLAIN = { filter: null, strength: 0, smoothing: 0, grain: 0, lens: 'none', lensLevel: 0 };
const look = () => (comparing ? PLAIN : lookOf(state));
const optionsOf = (s, maxSide) => ({ ratio: RATIOS[s.ratio], date: s.date, maxSide });

let toastTimer;
function toast(text, ms = 2200, undo) {
  $('toastText').textContent = text;
  $('undo').hidden = !undo;
  $('undo').onclick = () => { $('toast').classList.remove('show'); undo?.(); };
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), ms);
}

// ---------- Màn hình khởi động ----------
// Nền tím giữ tới khi camera có hình, hoặc khi cần hỏi người dùng; lâu nhất 1,6 giây.
let launching = true;
function endLaunch() {
  if (!launching) return;
  launching = false;
  setTimeout(() => {
    $('launch').classList.add('gone');
    tint();
    setTimeout(() => $('launch').remove(), 400);
  }, Math.max(0, 500 - performance.now()));
}
setTimeout(endLaunch, 1600);
// Thanh trạng thái đổi màu theo thanh trên cùng.
function tint() {
  document.querySelector('meta[name=theme-color]').content = isFull() || isWide() ? '#000000' : '#c9c8c3';
}

// ---------- Camera ----------
function notice(text, button) {
  if (text) endLaunch();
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
    notice('Trình duyệt này không mở được camera. Hãy mở bằng Safari.');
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
      if (stream === s) { stream = null; notice('Camera đã tạm dừng.', true); }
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

// Khung hình hiện tại của camera, hoặc null nếu chưa sẵn sàng.
function camera() {
  if (!stream || !video.videoWidth || video.readyState < 2) return null;
  return { src: video, w: video.videoWidth, h: video.videoHeight, mirror: state.facing === 'user' };
}

// ---------- Khung ngắm ----------
// Hai tỉ lệ dọc 3:4 và 9:16: khung ngắm tràn màn hình, hai thanh trên dưới trong suốt, filter và nhóm filter là hai dock bên phải.
// Điện thoại xoay ngang: luôn chụp 16:9, hình cao hết màn hình, mọi nút nằm đè lên.
const isWide = () => cramped.matches;
const isFull = () => RATIOS[state.ratio] < 1 && !reviewing() && !isWide();
const liveRatio = () => (isWide() ? '16:9' : state.ratio);

function layoutWide() {
  const box = $('finder').getBoundingClientRect(), view = $('view'), c = $('review');
  const r = reviewing() ? c.width / c.height : RATIOS['16:9'];
  const w = Math.max(1, Math.min(box.width, box.height * r)), h = w / r, spare = box.width - w;
  // Chia phần thừa theo bề rộng hai cột nút, để nút che hình ít nhất.
  const left = document.querySelector('.plate').getBoundingClientRect().right - box.left;
  const right = box.right - document.querySelector(reviewing() ? '.review-only' : '.live-only').getBoundingClientRect().left;
  const x = spare > left + right ? left + (spare - left - right) / 2 : spare * left / (left + right);
  Object.assign(view.style, { width: `${w}px`, height: `${h}px`, top: '', left: `${x}px` });
  const groups = $('dockGroups').getBoundingClientRect().left - box.left;
  Object.assign($('stamp').style, { fontSize: `${Math.min(w, h) * STAMP_SCALE}px`, right: `${Math.max(w * 0.06, x + w - groups + 12)}px`, bottom: panel === 'strip' ? '64px' : '116px' });
  $('docks').style.setProperty('--tab', `${Math.min(38, (box.height - 72) / $('dockGroups').children.length)}px`);
}

function layoutFull() {
  const box = $('finder').getBoundingClientRect(), view = $('view'), r = RATIOS[state.ratio];
  const bar = document.querySelector('.plate').getBoundingClientRect().bottom - box.top;
  // Màn hình ngắn thì hai đầu ảnh lấn ra ngoài tối đa 8%, ngắn hơn nữa mới thu nhỏ.
  const w = Math.max(1, Math.min(box.width, box.height * 1.08 * r)), h = w / r, spare = box.height - h;
  view.style.width = `${w}px`;
  view.style.height = `${h}px`;
  const floor = document.querySelector('.body').getBoundingClientRect().top - box.top;
  // Vừa khoảng giữa hai thanh thì nằm chính giữa, dài hơn thì chui xuống dưới hai thanh trong suốt.
  const y = h <= floor - bar ? (bar + floor - h) / 2 : spare > 0 ? Math.min(bar, spare) : spare / 2;
  view.style.left = '';
  view.style.top = `${y}px`;
  $('stamp').style.fontSize = `${w * STAMP_SCALE}px`;
  // Dòng ngày nhích vào để không bị dock và nút đổi camera che (ảnh chụp vẫn in ở góc).
  $('stamp').style.right = '96px';
  $('stamp').style.bottom = `${Math.max(h * 0.05, y + h - floor + 10)}px`;
  // Hai dock nằm sát trên thanh dưới cho vừa tầm ngón cái, tự thu lại khi thiếu chỗ.
  const room = floor - 10;
  $('docks').style.bottom = `${box.height - room}px`;
  // Dock nhóm chiếm tối đa một nửa chiều cao, phần còn lại cho tên filter.
  const height = room - bar - 10;
  $('docks').style.height = `${height}px`;
  $('docks').style.setProperty('--tab', `${Math.min(34, (height / 2 - 8) / $('dockGroups').children.length)}px`);
}

function layoutView() {
  if (app.classList.contains('wide')) { layoutWide(); settleDock(); return; }
  if (app.classList.contains('full')) { layoutFull(); settleDock(); return; }
  const box = $('finder').getBoundingClientRect(), view = $('view');
  view.style.left = view.style.top = $('stamp').style.right = $('stamp').style.bottom = '';
  const c = $('review'), r = reviewing() ? c.width / c.height : RATIOS[state.ratio];
  const gap = reviewing() ? 16 : 0;
  const w = Math.max(1, Math.min(box.width - gap, (box.height - gap) * r));
  view.style.width = `${w}px`;
  view.style.height = `${w / r}px`;
  $('stamp').style.fontSize = `${Math.min(w, w / r) * STAMP_SCALE}px`;
}

let liveAt = 0;

function loop() {
  requestAnimationFrame(loop);
  if (app.dataset.mode !== 'live') return;
  // Đang ghi ảnh thì khung ngắm chạy chậm lại một chút để nhường máy.
  const now = performance.now();
  if (queue.length && now - liveAt < 60) return;
  const cam = camera();
  if (!cam) return;
  liveAt = now;
  const r = RATIOS[liveRatio()], dpr = Math.min(devicePixelRatio || 1, 2);
  const w = Math.min(1080, Math.round($('view').clientWidth * dpr));
  if (w < 2) return;
  const h = Math.round(w / r);
  live.render(cam.src, cam.w, cam.h, w, h, look(), cam.mirror);
  endLaunch();
}

// ---------- Chụp ----------
// Lúc bấm chỉ chép khung hình rồi trả máy ngay; nén, làm ảnh nhỏ và ghi vào máy chạy nền phía sau.
const SESSION_GAP = 2 * 60 * 1000; // nghỉ quá 2 phút thì tính là lượt chụp mới
const BURST_DELAY = 350, BURST_EVERY = 180;
const queue = [], pool = [];
let processing = false, holdTimer, warned = false;

function capture() {
  const cam = camera();
  if (!cam) { toast('Camera chưa sẵn sàng'); return false; }
  if (queue.length >= 16) { toast('Đang lưu ảnh, chờ một chút'); return false; }
  playShutter();
  const c = pool.pop() || document.createElement('canvas');
  if (c.width !== cam.w || c.height !== cam.h) { c.width = cam.w; c.height = cam.h; }
  c.getContext('2d').drawImage(cam.src, 0, 0, cam.w, cam.h);
  const now = Date.now(), last = store.photos.at(-1);
  const id = Math.max(now, last ? last.id + 1 : 0);
  const p = {
    id, time: now, session: last && now - last.time < SESSION_GAP ? last.session : id,
    w: cam.w, h: cam.h, mirror: cam.mirror, settings: { ...pick(state), ratio: liveRatio() }, canvas: c,
  };
  store.photos.push(p);
  queue.push(p);
  $('flash').getAnimations().forEach(a => a.cancel());
  $('flash').animate([{ opacity: 0.85 }, { opacity: 0 }], 130);
  showLatest();
  processQueue();
  return true;
}

const toBlob = (c, q) => new Promise((ok, fail) => c.toBlob(b => (b ? ok(b) : fail(new Error('toBlob'))), 'image/jpeg', q));

async function makeThumb(p, src) {
  await need(p.settings.filter);
  const k = Math.min(1, 720 / Math.max(p.w, p.h)), small = document.createElement('canvas');
  small.width = Math.round(p.w * k); small.height = Math.round(p.h * k);
  small.getContext('2d').drawImage(src, 0, 0, small.width, small.height);
  const c = compose(work, { src: small, w: small.width, h: small.height, mirror: p.mirror, date: new Date(p.time) },
    lookOf(p.settings), optionsOf(p.settings, 480));
  store.setThumb(p, await (await toBlob(c, 0.85)).arrayBuffer());
}

// Độ nét vùng giữa ảnh (phương sai Laplace), để gợi ý tấm không bị rung.
const probe = document.createElement('canvas');
probe.width = probe.height = 320;
const probeCtx = probe.getContext('2d', { willReadFrequently: true });
function sharpness(src, w, h) {
  const n = 320, side = Math.min(w, h) * 0.6;
  probeCtx.drawImage(src, (w - side) / 2, (h - side) / 2, side, side, 0, 0, n, n);
  const d = probeCtx.getImageData(0, 0, n, n).data, g = new Float32Array(n * n);
  for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
  let sum = 0, sq = 0, count = 0;
  for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) {
    const i = y * n + x, v = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - n] - g[i + n];
    sum += v; sq += v * v; count++;
  }
  return sq / count - (sum / count) ** 2;
}

// Ghi hết ảnh gốc trước (đóng app đột ngột cũng không mất), rồi mới làm ảnh nhỏ.
async function processQueue() {
  if (processing) return;
  processing = true;
  while (queue.length) {
    await sleep(0);
    const raw = queue.find(p => !p.tried && !p.gone), p = raw || queue[0], c = p.canvas;
    try {
      if (raw) {
        p.tried = true;
        if (!await store.savePhoto(p, await toBlob(c, 0.95)) && !warned) {
          warned = true;
          toast('Máy không cho lưu vào thư viện. Hãy lưu ảnh vào app Ảnh trước khi đóng.', 6000);
        }
        continue;
      }
      if (!p.gone) {
        p.sharp = sharpness(c, p.w, p.h);
        await makeThumb(p, c);
        store.updatePhoto(p);
        showLatest();
      }
      // Ghi hỏng thì giữ ảnh trong bộ nhớ, vẫn xem và lưu được.
      if (p.stored || p.blob || p.gone) {
        p.canvas = null;
        if (shot?.src !== c && pool.length < 4) pool.push(c);
      }
    } catch (e) {
      console.error(e);
      if (raw) continue;
    }
    queue.splice(queue.indexOf(p), 1);
    if (app.dataset.mode === 'gallery') drawGallery();
  }
  processing = false;
}

function showLatest() {
  const list = latestSession(), last = [...list].reverse().find(p => p.url);
  $('lastShot').hidden = !last;
  if (last) $('lastShot').src = last.url;
  $('shotCount').textContent = list.length;
  $('shotCount').hidden = !list.length;
}

async function countdown(seconds) {
  // Đếm theo đồng hồ, để máy bận cũng không đếm chậm đi.
  const end = performance.now() + seconds * 1000;
  for (let left; (left = end - performance.now()) > 0 && !cancelled;) {
    $('count').textContent = Math.ceil(left / 1000);
    $('count').hidden = false;
    await sleep(Math.min(100, left));
  }
  $('count').hidden = true;
}

async function press() {
  if (busy) { cancelled = true; return; }
  if (!state.timer) {
    // Bấm là chụp; giữ nút thì chụp liên tục tới khi thả.
    if (!capture()) return;
    clearTimeout(holdTimer);
    const again = () => {
      if (queue.length < 8 && !capture()) return;
      holdTimer = setTimeout(again, BURST_EVERY);
    };
    holdTimer = setTimeout(again, BURST_DELAY);
    return;
  }
  if (!camera()) { toast('Camera chưa sẵn sàng'); return; }
  busy = true; cancelled = false;
  $('shutter').classList.add('busy');
  $('shutter').setAttribute('aria-label', 'Dừng');
  lockControls();
  await countdown(state.timer);
  busy = false;
  $('shutter').classList.remove('busy');
  $('shutter').setAttribute('aria-label', 'Chụp');
  lockControls();
  if (!cancelled) capture();
}
const release = () => clearTimeout(holdTimer);

// ---------- Đọc lại ảnh đã lưu ----------
async function loadFile(file) {
  const img = new Image(), url = URL.createObjectURL(file);
  try {
    img.src = url;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext('2d').drawImage(img, 0, 0);
    return { src: c, w: c.width, h: c.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// ---------- Xem lại và lưu ----------
let exportJob = null, exportTimer, reviewQueued = false;

async function loadPhoto(p) {
  const s = p.canvas ? { src: p.canvas, w: p.w, h: p.h } : await loadFile(await store.sourceOf(p));
  return { ...s, mirror: p.mirror, date: new Date(p.time), photo: p };
}

async function makeFile(s, settings) {
  await need(settings.filter);
  const d = s.date, n = (v, l = 2) => String(v).padStart(l, '0');
  const name = `linhdicafe-${d.getFullYear()}${n(d.getMonth() + 1)}${n(d.getDate())}-${n(d.getHours())}${n(d.getMinutes())}${n(d.getSeconds())}-${n(d.getMilliseconds(), 3)}.jpg`;
  const blob = await toBlob(compose(work, s, lookOf(settings), optionsOf(settings, 4096)), 0.94);
  return new File([blob], name, { type: 'image/jpeg' });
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
    job.promise = makeFile(shot, pick(state)).then(f => (job.file = f));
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
      const c = compose(work, shot, look(), optionsOf(state, 1280)), v = $('review');
      v.width = c.width; v.height = c.height;
      v.getContext('2d').drawImage(c, 0, 0);
      layoutView();
    } catch (e) {
      console.error(e);
      toast('Không xử lý được ảnh, hãy thử lại');
    }
  });
}

function setMode(mode) {
  app.dataset.mode = mode;
  $('live').hidden = mode === 'review';
  $('review').hidden = mode !== 'review';
  $('gallery').hidden = mode !== 'gallery';
  if (mode !== 'review') $('place').hidden = true;
}

function openReview(next, settings) {
  if (!work) return;
  if (!cameraState) cameraState = { ...state };
  Object.assign(state, settings);
  shot = next;
  setMode('review');
  const p = next.photo, list = siblings();
  $('place').hidden = list.length < 2;
  $('place').textContent = `${list.indexOf(p) + 1}/${list.length}`;
  refresh();
}

// Lướt qua lại theo đúng thứ tự trong lưới: mới nhất trước.
const siblings = () => [...store.photos].reverse();

let opening = 0;
async function openPhoto(p) {
  const id = ++opening;
  try {
    const [s] = await Promise.all([loadPhoto(p), need(p.settings.filter)]);
    if (id !== opening) return;
    openReview(s, p.settings);
  } catch (e) {
    console.error(e);
    toast('Không mở được ảnh này');
  }
}

// Ghi lại filter đã đổi trên ảnh đang xem.
function commitEdit() {
  clearTimeout(exportTimer);
  exportJob = null;
  comparing = false;
  const p = shot.photo, now = pick(state);
  if (JSON.stringify(now) === JSON.stringify(pick(p.settings))) return;
  p.settings = now;
  p.saved = false;
  makeThumb(p, shot.src).then(() => {
    store.updatePhoto(p);
    if (app.dataset.mode === 'gallery') drawGallery();
  }, console.error);
}

function step(d) {
  const p = shot.photo;
  const list = siblings(), q = list[list.indexOf(p) + d];
  if (!q) return;
  commitEdit();
  openPhoto(q);
}

function closeReview() {
  opening++;
  commitEdit();
  shot = null;
  Object.assign(state, cameraState);
  cameraState = null;
  openGallery();
}

// ---------- Thư viện ----------
let idleTimer;
function openGallery() {
  release();
  cancelled = true;
  setMode('gallery');
  refresh();
  setCulling(false);
  // Giữ camera chạy một lúc để quay lại chụp được ngay.
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => { if (app.dataset.mode !== 'live') stopCamera(); }, 60000);
}

function closeGallery() {
  setCulling(false);
  clearTimeout(idleTimer);
  setMode('live');
  refresh();
  showLatest();
  if (!camera()) startCamera();
}

let culling = false;
const cull = createCull({
  render: async p => {
    const [s] = await Promise.all([loadPhoto(p), need(p.settings.filter)]);
    return toBlob(compose(work, s, lookOf(p.settings), optionsOf(p.settings, 2400)), 0.92);
  },
  commit: list => {
    if (list.length) removePhotos(list);
    setCulling(false);
  },
});

function setCulling(on) {
  culling = on && store.photos.length > 0;
  $('photos').hidden = culling;
  $('cull').hidden = !culling;
  $('galleryTitle').textContent = culling ? 'Xóa ảnh' : 'Thư viện';
  cull.set(culling);
  drawGallery();
}

function drawGallery() {
  $('cullSwitch').disabled = !store.photos.length;
  $('cullSwitch').setAttribute('aria-checked', culling);
  if (culling) cull.refresh(); else renderGallery($('photos'), { open: openPhoto, save: savePhotos, packs: () => askPack() });
}

// Xóa có thể hoàn tác trong 6 giây, sau đó mới xóa hẳn khỏi máy.
let trash = null;
function emptyTrash() {
  if (!trash) return;
  clearTimeout(trash.timer);
  store.erasePhotos(trash.list);
  trash = null;
}
function removePhotos(list) {
  emptyTrash();
  store.hidePhotos(list);
  trash = { list, timer: setTimeout(emptyTrash, 6000) };
  if (app.dataset.mode === 'gallery') drawGallery();
  toast(`Đã xóa ${list.length} ảnh`, 5500, () => {
    if (!trash) return;
    clearTimeout(trash.timer);
    store.restorePhotos(trash.list);
    trash = null;
    if (app.dataset.mode === 'gallery') drawGallery();
    showLatest();
  });
}

let batch = null;
function prepare(list) {
  list = list.slice(0, 10); // mỗi lần tối đa 10 tấm cho nhẹ máy
  const key = JSON.stringify(list.map(p => [p.id, p.settings]));
  if (batch?.key === key) return batch;
  const job = batch = { key, list, files: null };
  job.promise = (async () => {
    const files = [];
    for (const p of list) {
      files.push(await makeFile(await loadPhoto(p), p.settings));
      await sleep(0);
    }
    return (job.files = files);
  })();
  job.promise.catch(() => { if (batch === job) batch = null; });
  return job;
}

async function savePhotos(list) {
  if (!list.length) return;
  const job = prepare(list);
  try {
    if (!job.files) toast(`Đang tráng ${job.list.length} ảnh…`, 60000);
    const files = job.files || await job.promise;
    $('toast').classList.remove('show');
    if (!await deliver(files)) return;
    for (const p of job.list) { p.saved = true; store.updatePhoto(p); }
    batch = null;
    if (app.dataset.mode === 'gallery') drawGallery();
  } catch (e) {
    console.error(e);
    toast('Không tạo được ảnh, hãy thử lại');
  }
}

// Đưa file ra ngoài app. Trả về true nếu người dùng đã lưu.
async function deliver(files) {
  if (navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files });
      return true;
    } catch (e) {
      if (e.name === 'NotAllowedError') toast('Ảnh đã xong, bấm lưu lần nữa');
      else if (e.name !== 'AbortError') { console.error(e); toast('Không mở được bảng chia sẻ'); }
      return false;
    }
  }
  for (const f of files) {
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(f), download: f.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  toast('Đã tải ảnh xuống');
  return true;
}

async function save() {
  const p = shot.photo;
  try {
    const job = startExport();
    if (!job.file) toast('Đang tráng ảnh…');
    const file = job.file || await job.promise;
    if (await deliver([file])) {
      p.saved = true;
      if (shot?.photo === p) {
        // Ghi filter vừa đổi trước, để không bị đánh dấu là chưa lưu.
        p.settings = pick(state);
        await makeThumb(p, shot.src);
      }
      store.updatePhoto(p);
    }
  } catch (e) {
    console.error(e);
    toast('Không tạo được ảnh, hãy thử lại');
  }
}

// ---------- Nút bấm ----------
function buildTabs() {
  const html = [...groups, { id: 'adjust', name: 'Chỉnh' }]
    .map(c => `<button type="button" data-id="${esc(c.id)}"><span>${esc(c.name)}</span></button>`).join('');
  $('tabs').innerHTML = $('dockGroups').innerHTML = html;
}

const ADD = { id: '+', name: 'Nạp bộ filter' };

// ---------- Filter yêu thích ----------
// Có sao thì lên đầu nhóm của nó, bỏ sao thì về đúng chỗ cũ; thứ tự còn lại giữ nguyên.
const FAVORITES = 'may-film-favorites';
const favorites = new Set();
try { for (const id of JSON.parse(localStorage.getItem(FAVORITES)) || []) favorites.add(id); } catch { /* dữ liệu hỏng thì bỏ qua */ }
const tabFilters = () => {
  const list = groups.find(g => g.id === state.tab)?.filters || [];
  return [...list.filter(f => favorites.has(f.id)), ...list.filter(f => !favorites.has(f.id))];
};
const STAR = svg('<path d="m12 3.200 2.700 5.600 6.100.800-4.500 4.300 1.100 6.100-5.400-3-5.400 3 1.100-6.100-4.500-4.300 6.100-.800z"/>');
const starLabel = f => `${favorites.has(f.id) ? 'Bỏ yêu thích' : 'Yêu thích'}: ${f.name}`;
const starButton = f => (f === ADD ? '' : `<button type="button" class="star${favorites.has(f.id) ? ' on' : ''}" data-star="${esc(f.id)}" aria-label="${esc(starLabel(f))}">${STAR}</button>`);

function toggleFavorite(id) {
  if (!favorites.delete(id)) favorites.add(id);
  try { localStorage.setItem(FAVORITES, JSON.stringify([...favorites])); } catch { /* chế độ riêng tư */ }
  const order = tabFilters();
  for (const box of [$('dockRoll'), $('strip')]) {
    const items = new Map([...box.querySelectorAll('.item')].map(el => [el.querySelector('[data-star]')?.dataset.star, el]));
    if (!items.has(id)) continue;
    const { scrollLeft, scrollTop } = box, before = new Map([...items.values()].map(el => [el, el.getBoundingClientRect()]));
    const star = items.get(id).querySelector('.star');
    star.classList.toggle('on', favorites.has(id));
    star.setAttribute('aria-label', starLabel(FILTERS.get(id)));
    for (const f of order) box.append(items.get(f.id));
    box.scrollLeft = scrollLeft;
    box.scrollTop = scrollTop;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) continue;
    // Các dòng trượt nhẹ tới chỗ mới, để thấy filter vừa đi đâu.
    for (const [el, a] of before) {
      const b = el.getBoundingClientRect(), x = a.left - b.left, y = a.top - b.top;
      if (x || y) el.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
    }
  }
}

function buildStrip() {
  const strip = $('strip'), tile = f => `<div class="item"><button type="button" class="film" data-id="${esc(f.id)}">${esc(f.name)}</button>${f.id ? starButton(f) : ''}</div>`;
  // Giữ nguyên ô "Gốc", chỉ thay các ô filter.
  if (!strip.firstElementChild) strip.innerHTML = tile({ id: '', name: 'Gốc' });
  while (strip.children.length > 1) strip.lastElementChild.remove();
  strip.insertAdjacentHTML('beforeend', groups.length ? tabFilters().map(tile).join('') : tile(ADD));
  strip.scrollLeft = 0;
  strip.querySelector(`[data-id="${CSS.escape(state.filter)}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest' });
}

function lockControls() {
  $('ratio').disabled = busy;
  $('timer').disabled = busy || reviewing();
  $('open').disabled = $('flip').disabled = busy;
}

function refresh() {
  app.classList.toggle('full', isFull());
  app.classList.toggle('wide', isWide());
  if (!launching) tint();
  const lens = LENSES.find(l => l.id === state.lens), level = state[`lens-${lens.id}`];
  $('ratioV').textContent = state.ratio;
  $('timerV').textContent = `${state.timer}s`;
  $('timer').classList.toggle('on', state.timer > 0);
  $('lensV').innerHTML = level ? lens.code : svg(LENS_ICON);
  $('lens').classList.toggle('on', !!level);
  $('lens').setAttribute('aria-expanded', panel === 'lens');
  $('lens').setAttribute('aria-label', `Kính lọc: ${lens.name}`);
  for (const b of $('glass').children) b.setAttribute('aria-pressed', b.dataset.id === state.lens);
  $('lensName').textContent = lens.name;
  $('lensLevel').disabled = lens.id === 'none';
  $('lensLevel').value = level || 0;
  $('lensLevel').nextElementSibling.textContent = level ?? '';
  $('date').classList.toggle('on', state.date);
  $('date').setAttribute('aria-pressed', state.date);
  $('stamp').hidden = !state.date || reviewing();
  $('stamp').textContent = dateText(new Date());
  $('strip').hidden = panel !== 'strip';
  $('sliders').hidden = panel !== 'adjust';
  $('lensPanel').hidden = panel !== 'lens';
  for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.id === (panel === 'strip' ? state.tab : panel));
  for (const b of $('strip').querySelectorAll('[data-id]')) b.setAttribute('aria-pressed', b.dataset.id === state.filter);
  for (const k of ['strength', 'smoothing', 'grain']) {
    $(k).value = state[k];
    $(k).nextElementSibling.textContent = state[k];
  }
  refreshDock();
  lockControls();
  persist();
  if (reviewing()) { drawReview(); prepareExport(); } else if (app.dataset.mode === 'live') layoutView();
}

// Đổi nhóm filter: các ô mới lướt nhẹ vào cùng lúc. Ô "Gốc" luôn đứng yên.
function slideIn(elements, direction) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const el of elements) {
    el.animate([{ transform: `translateX(${28 * direction}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: 240, easing: 'cubic-bezier(.2, .8, .3, 1)' });
  }
}

// Dock của khung dọc. Mục đang chọn to hơn và có dấu vàng.
let dockTab = null;
$('dockGroups').addEventListener('click', e => {
  const id = e.target.closest('button')?.dataset.id;
  if (!id) return;
  selectTab(id === 'adjust' && panel === 'adjust' ? state.tab : id);
  if (id !== 'adjust') playNames();
});
// Đổi nhóm thì từng tên filter lật xuống như bảng giờ tàu. Ô "Gốc" luôn đứng yên.
function playNames() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = $('dockRoll').getBoundingClientRect();
  const visible = [...$('dockRoll').children].filter(b => { const r = b.getBoundingClientRect(); return r.bottom > box.top && r.top < box.bottom && r.right > box.left && r.left < box.right; });
  visible.forEach((b, i) => {
    const text = b.querySelector('span');
    text.getAnimations().forEach(a => a.cancel());
    text.animate([{ transform: 'perspective(240px) rotateX(-90deg)', opacity: 0 }, { transform: 'perspective(240px) rotateX(0)', opacity: 1 }],
      { duration: 300, delay: i * 45, easing: 'ease-out', fill: 'backwards' });
  });
}
function refreshDock() {
  if (!isFull() && !isWide()) return;
  if (dockTab !== state.tab) {
    dockTab = state.tab;
    $('dockRoll').innerHTML = (groups.length ? tabFilters() : [ADD])
      .map(f => `<div class="item">${starButton(f)}<button type="button" data-id="${esc(f.id)}" data-name="${esc(f.name)}"><span>${esc(f.name)}</span></button></div>`).join('');
    $('dockRoll').scrollTo(0, 0);
    dockShape = '';
  }
  for (const b of $('dockFilters').querySelectorAll('[data-id]')) b.setAttribute('aria-pressed', b.dataset.id === state.filter);
  for (const b of $('dockGroups').children) b.setAttribute('aria-pressed', b.dataset.id === (panel === 'adjust' ? panel : state.tab));
}
// Danh sách dài thì cuộn. Khi vừa dựng lại hoặc xoay máy, cuộn sẵn tới filter đang chọn.
let dockShape = '';
function showChosen(smooth) {
  const b = $('dockRoll').querySelector('[aria-pressed=true]'), roll = $('dockRoll');
  if (!b) return;
  const a = b.getBoundingClientRect(), r = roll.getBoundingClientRect();
  roll.scrollBy({ left: a.left + a.width / 2 - r.left - r.width / 2, top: a.top + a.height / 2 - r.top - r.height / 2, behavior: smooth ? 'smooth' : 'auto' });
}
function settleDock() {
  const shape = app.className;
  if (dockShape === shape || app.dataset.mode === 'gallery') return;
  dockShape = shape;
  showChosen();
}
function chooseFilter(id) {
  if (id === ADD.id) { askPack(); return false; }
  state.filter = id;
  refresh();
  return true;
}
$('dockFilters').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b?.dataset.star) toggleFavorite(b.dataset.star);
  else if (b && chooseFilter(b.dataset.id)) showChosen(true);
});

// ---------- Nạp bộ filter ----------
// Dựng lại các danh sách theo bộ đang có, rồi đọc dần các nhóm còn lại lúc máy rảnh.
async function usePacks() {
  packsReady = true;
  const chosen = s => {
    if (s.filter && !FILTERS.get(s.filter)?.group) s.filter = '';
    if (!groups.some(g => g.id === s.tab)) s.tab = FILTERS.get(s.filter)?.group || groups[0]?.id || '';
  };
  // Đang xem ảnh thì cài đặt camera nằm ở cameraState.
  chosen(cameraState || state);
  if (cameraState) state.tab = cameraState.tab;
  dockTab = null;
  buildTabs();
  buildStrip();
  refresh();
  for (const id of new Set([state.tab, FILTERS.get(state.filter)?.group, ...groups.map(g => g.id)])) {
    if (!id) continue;
    await loadGroup(id).catch(console.error);
    if (FILTERS.get(state.filter)?.group === id) refresh();
    await sleep(120);
  }
}
function askPack() {
  $('packText').textContent = isApple() && !standalone()
    ? 'Bạn đang mở bằng Safari. Hãy thêm app vào màn hình chính, mở từ icon rồi mới nạp, vì icon không dùng chung bộ filter với Safari.'
    : 'Chọn file LinhDiCafe-filter.bin đã lưu trong máy. Chỉ cần làm một lần.';
  $('packTitle').textContent = groups.length ? 'Nạp lại bộ filter' : 'Nạp bộ filter';
  if (!$('pack').open) $('pack').showModal();
}
$('packNo').addEventListener('click', () => $('pack').close());
$('packYes').addEventListener('click', () => $('packFile').click());
$('pack').addEventListener('cancel', e => { if ($('packYes').disabled) e.preventDefault(); });
$('packFile').addEventListener('change', async () => {
  const file = $('packFile').files[0], first = !groups.length;
  $('packFile').value = '';
  if (!file) return;
  $('packYes').disabled = $('packNo').disabled = true;
  try {
    const { count, kept } = await importPack(file, k => { $('packText').textContent = `Đang nạp ${Math.round(k * 100)}%`; });
    if (first && !cameraState) Object.assign(state, { tab: groups[0].id, filter: groups[0].filters[0].id, strength: 100 });
    usePacks();
    $('pack').close();
    if (kept) toast(`Đã nạp ${count} filter`);
    else toast('Đã nạp filter nhưng máy không cho lưu lại. Lần mở sau phải nạp lại.', 6000);
  } catch (e) {
    console.error(e);
    $('packText').textContent = e.friendly ? e.message : 'Không đọc được file. Hãy thử lại.';
  }
  $('packYes').disabled = $('packNo').disabled = false;
});

const next = (list, v) => list[(list.indexOf(v) + 1) % list.length];

const PANELS = { strip: 'strip', adjust: 'sliders', lens: 'lensPanel' };
function openPanel(name, direction) {
  if (panel === name) return;
  panel = name;
  refresh();
  slideIn([$(PANELS[name])], direction);
}

function selectTab(id) {
  if (id === 'adjust') { openPanel('adjust', 1); return; }
  loadGroup(id).then(refresh, console.error);
  const order = groups.map(c => c.id), direction = Math.sign(order.indexOf(id) - order.indexOf(state.tab));
  const wasStrip = panel === 'strip';
  if (direction) { state.tab = id; buildStrip(); }
  if (!wasStrip) { openPanel('strip', -1); return; }
  if (!direction) return;
  refresh();
  slideIn([...$('strip').children].slice(1), direction);
}
$('tabs').addEventListener('click', e => {
  const id = e.target.closest('button')?.dataset.id;
  if (id) selectTab(id);
});
cramped.addEventListener('change', refresh);
$('lens').addEventListener('click', () => (panel === 'lens' ? openPanel('strip', -1) : openPanel('lens', 1)));
$('glass').innerHTML = LENSES.map(l => `<button type="button" data-id="${l.id}"><b>${l.code}</b>${l.level ? `<span>${l.name}</span>` : ''}</button>`).join('');
$('glass').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  state.lens = b.dataset.id;
  // Mức đang ở 0 thì chọn lại sẽ không thấy gì, nên trả về mặc định.
  const key = `lens-${state.lens}`;
  if (state[key] === 0) state[key] = DEFAULTS[key];
  refresh();
});
$('lensLevel').addEventListener('input', () => { state[`lens-${state.lens}`] = +$('lensLevel').value; refresh(); });
$('strip').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.star) toggleFavorite(b.dataset.star);
  else if (chooseFilter(b.dataset.id)) b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
});
for (const k of ['strength', 'smoothing', 'grain']) {
  $(k).addEventListener('input', () => { state[k] = +$(k).value; refresh(); });
}
$('ratio').addEventListener('click', () => { state.ratio = next(Object.keys(RATIOS).filter(r => r !== '16:9' || reviewing()), state.ratio); refresh(); });
$('timer').addEventListener('click', () => { state.timer = next([0, 3, 10], state.timer); refresh(); });
$('date').addEventListener('click', () => { state.date = !state.date; refresh(); });
$('flip').addEventListener('click', () => {
  state.facing = state.facing === 'user' ? 'environment' : 'user';
  refresh();
  startCamera();
});
$('shutter').addEventListener('pointerdown', e => { if (e.button === 0) press(); });
for (const ev of ['pointerup', 'pointercancel', 'blur']) addEventListener(ev, release);
$('shutter').addEventListener('click', e => { if (!e.detail) { press(); release(); } }); // bàn phím, VoiceOver
$('open').addEventListener('click', openGallery);
$('back').addEventListener('click', closeGallery);
$('cullSwitch').addEventListener('click', () => setCulling(!culling));
$('retake').addEventListener('click', closeReview);
$('drop').addEventListener('click', () => {
  const p = shot.photo, list = siblings(), i = list.indexOf(p), q = list[i + 1] || list[i - 1];
  commitEdit();
  removePhotos([p]);
  if (q) openPhoto(q); else closeReview();
});
$('save').addEventListener('click', save);
$('noticeBtn').addEventListener('click', startCamera);

const compare = on => {
  if (comparing === on) return;
  comparing = on;
  if (reviewing()) drawReview();
};
// Giữ vào ảnh để xem bản gốc, vuốt ngang để sang tấm khác.
let touch = null;
$('view').addEventListener('pointerdown', e => {
  touch = { x: e.clientX, y: e.clientY, timer: setTimeout(() => compare(true), 200) };
});
$('view').addEventListener('pointermove', e => {
  if (touch && !comparing && Math.hypot(e.clientX - touch.x, e.clientY - touch.y) > 12) clearTimeout(touch.timer);
});
const endTouch = e => {
  if (!touch) return;
  clearTimeout(touch.timer);
  const dx = e.clientX - touch.x;
  if (e.type === 'pointerup' && !comparing && reviewing() && Math.abs(dx) > 45) step(dx < 0 ? 1 : -1);
  touch = null;
  compare(false);
};
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, endTouch);
document.addEventListener('contextmenu', e => e.preventDefault());

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { cancelled = true; release(); stopCamera(); } else if (asked && app.dataset.mode === 'live') startCamera();
});
addEventListener('pagehide', emptyTrash);
new ResizeObserver(layoutView).observe($('finder'));

// ---------- Tự lấy bản mới ----------
// Mở từ icon thường chỉ là mở lại trang đang nằm trong bộ nhớ, nên lúc quay lại phải tự hỏi xem có bản mới không.
async function keepFresh() {
  let hiddenAt = 0, shownAt = 0, stale = false;
  const idle = () => !busy && !queue.length && !trash && app.dataset.mode === 'live' && !$('install').open && !$('pack').open;
  try {
    const registration = await navigator.serviceWorker.register('sw.js');
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        hiddenAt = Date.now();
        if (stale && idle()) location.reload();
      } else if (Date.now() - hiddenAt > 30000) {
        shownAt = Date.now();
        registration.update().catch(() => {});
      }
    });
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!shownAt) return; // vừa mở trang thì các file đã là bản mới
      // Vừa quay lại thì đổi luôn; đang dùng dở thì đợi lần rời app tới.
      if (Date.now() - shownAt < 5000 && idle()) location.reload(); else stale = true;
    });
  } catch (e) {
    console.error(e);
  }
}

// ---------- Khởi động ----------
$('dateCap').textContent = `'${String(new Date().getFullYear() % 100).padStart(2, '0')}`;
buildTabs();
buildStrip();
refresh();
const packs = openPacks().catch(console.error).then(usePacks);
document.fonts?.load('700 20px DSEG').catch(() => {});
store.openStore().then(async () => {
  showLatest();
  // Tấm nào bị tắt app giữa chừng, chưa có ảnh nhỏ, thì làm bù.
  for (const p of store.photos.filter(q => q.stored && !q.thumb)) {
    const s = await loadPhoto(p);
    p.sharp = sharpness(s.src, s.w, s.h);
    await makeThumb(p, s.src);
    store.updatePhoto(p);
    showLatest();
    if (app.dataset.mode === 'gallery') drawGallery();
  }
}).catch(console.error);
navigator.storage?.persist?.().catch(() => {});
if (live && work) {
  // Hỏi thêm vào màn hình chính trước, để hai hộp thoại không chồng lên nhau.
  askInstall().then(async () => {
    asked = true;
    startCamera();
    await packs;
    // iPhone: Safari và icon ngoài màn hình có kho riêng, nên chỉ mời nạp khi đã mở từ icon.
    if (!groups.length && (standalone() || !isApple())) askPack();
  });
  loop();
} else {
  notice('Máy này chưa hỗ trợ xử lý filter. Hãy cập nhật iOS lên bản mới hơn (từ iOS 15).');
}
if ('serviceWorker' in navigator && location.protocol === 'https:') keepFresh();
