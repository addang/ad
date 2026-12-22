// Chế độ xóa ảnh: dải ảnh nhỏ của lượt chụp gần nhất, ảnh lớn để soi, đánh dấu rồi mới chốt.
import { latestSession, sharpest, timeText } from './gallery.js';

const $ = id => document.getElementById(id);
const MAX_ZOOM = 5;

// render(p): trả về Blob ảnh lớn đã áp filter. commit(list): xóa thật các ảnh đã đánh dấu.
export function createCull({ render, commit }) {
  const marked = new Set(); // id các ảnh sẽ xóa; giữ lại nếu tắt chế độ mà chưa chốt
  const big = new Map();    // id -> URL ảnh lớn
  let on = false, selected = null, round = 0;
  const view = { s: 1, x: 0, y: 0 }, size = { w: 3, h: 4 };

  function draw() {
    const list = latestSession();
    if (!on || !list.length) return;
    if (!list.includes(selected)) selected = list[0];
    $('cullInfo').textContent = `${list.length} ảnh, ${timeText(list[0].time)}`;

    const strip = $('cullStrip');
    list.forEach((p, i) => {
      let b = strip.children[i];
      if (!b) {
        b = document.createElement('button');
        b.type = 'button';
        b.append(Object.assign(document.createElement('img'), { alt: '', draggable: false }));
        strip.append(b);
      }
      b.dataset.id = p.id;
      if (p.url && b.firstChild.src !== p.url) b.firstChild.src = p.url;
      b.setAttribute('aria-pressed', p === selected);
      b.classList.toggle('marked', marked.has(p.id));
      b.setAttribute('aria-label', `Tấm ${i + 1}${marked.has(p.id) ? ', sẽ xóa' : ''}`);
    });
    while (strip.children.length > list.length) strip.lastChild.remove();

    const gone = marked.has(selected.id), src = big.get(selected.id) || selected.url || '';
    if (src && $('big').src !== src) $('big').src = src;
    $('stage').classList.toggle('marked', gone);
    $('mark').textContent = gone ? 'Hoàn tác' : 'Xóa';
    $('mark').setAttribute('aria-pressed', gone);
    $('bigTag').hidden = !gone && selected !== sharpest(list);
    $('bigTag').textContent = gone ? 'Sẽ xóa' : 'Nét nhất';
    $('bigTag').classList.toggle('best', !gone);

    const n = list.filter(p => marked.has(p.id)).length;
    $('commit').textContent = !n ? `Chốt, giữ cả ${list.length} ảnh`
      : n === list.length ? `Chốt, xóa cả ${n} ảnh` : `Chốt, xóa ${n}, giữ ${list.length - n}`;
  }

  // Tráng ảnh lớn lần lượt, tấm đang xem luôn được ưu tiên.
  async function develop() {
    const id = ++round, failed = new Set();
    while (on && id === round) {
      const todo = latestSession().filter(p => !big.has(p.id) && !failed.has(p.id));
      const p = todo.includes(selected) ? selected : todo[0];
      if (!p) return;
      try {
        const blob = await render(p);
        if (!on || id !== round) return;
        big.set(p.id, URL.createObjectURL(blob));
        if (p === selected) draw();
      } catch (e) {
        console.error(e);
        failed.add(p.id);
      }
      await new Promise(r => setTimeout(r));
    }
  }

  function select(p) {
    if (!p) return;
    selected = p;
    draw();
    // Giữ nguyên mức phóng to để so cùng một chỗ giữa các tấm.
    $('cullStrip').querySelector('[aria-pressed=true]').scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }
  function step(d) {
    const list = latestSession();
    select(list[list.indexOf(selected) + d]);
  }

  // ---------- Phóng to để soi ----------
  function place(s = view.s, x = view.x, y = view.y) {
    const img = $('big'), W = $('stage').clientWidth, H = $('stage').clientHeight;
    // Lúc đang đổi ảnh, kích thước tạm bằng 0 nên dùng lại của tấm trước.
    if (img.naturalWidth) { size.w = img.naturalWidth; size.h = img.naturalHeight; }
    const fit = Math.min(W / size.w, H / size.h);
    view.s = Math.min(MAX_ZOOM, Math.max(1, s));
    const mx = Math.max(0, (size.w * fit * view.s - W) / 2), my = Math.max(0, (size.h * fit * view.s - H) / 2);
    view.x = Math.min(mx, Math.max(-mx, x));
    view.y = Math.min(my, Math.max(-my, y));
    img.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.s})`;
  }
  // Phóng quanh điểm (px, py) tính từ tâm khung.
  const zoomAt = (s, px, py) => {
    const k = Math.min(MAX_ZOOM, Math.max(1, s)) / view.s;
    place(s, px - (px - view.x) * k, py - (py - view.y) * k);
  };

  const stage = $('stage'), fingers = new Map();
  let start = null, lastTap = null;
  const local = e => {
    const r = stage.getBoundingClientRect();
    return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 };
  };
  stage.addEventListener('pointerdown', e => {
    stage.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, local(e));
    start = fingers.size === 1 ? { ...local(e), t: e.timeStamp } : null;
  });
  stage.addEventListener('pointermove', e => {
    const old = fingers.get(e.pointerId);
    if (!old) return;
    const now = local(e);
    if (fingers.size === 2) {
      const other = [...fingers].find(([id]) => id !== e.pointerId)[1];
      const before = Math.hypot(old.x - other.x, old.y - other.y), after = Math.hypot(now.x - other.x, now.y - other.y);
      if (before > 0) zoomAt(view.s * after / before, (now.x + other.x) / 2, (now.y + other.y) / 2);
    } else if (view.s > 1) {
      place(view.s, view.x + now.x - old.x, view.y + now.y - old.y);
    }
    fingers.set(e.pointerId, now);
  });
  const lift = e => {
    if (!fingers.delete(e.pointerId) || !start || e.type !== 'pointerup') return;
    const p = local(e), dx = p.x - start.x, moved = Math.hypot(dx, p.y - start.y);
    if (moved < 12 && e.timeStamp - start.t < 300) {
      if (lastTap && e.timeStamp - lastTap.t < 320 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 30) {
        zoomAt(view.s > 1 ? 1 : 2.5, p.x, p.y);
        lastTap = null;
      } else lastTap = { ...p, t: e.timeStamp };
    } else if (view.s === 1 && Math.abs(dx) > 45) step(dx < 0 ? 1 : -1);
    start = null;
  };
  stage.addEventListener('pointerup', lift);
  stage.addEventListener('pointercancel', lift);
  $('big').addEventListener('load', () => place());

  $('cullStrip').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) select(latestSession().find(p => p.id === +b.dataset.id));
  });
  $('mark').addEventListener('click', () => {
    if (!marked.delete(selected.id)) marked.add(selected.id);
    draw();
  });
  $('commit').addEventListener('click', () => {
    const list = latestSession().filter(p => marked.has(p.id));
    marked.clear();
    commit(list);
  });

  return {
    draw,
    set(value) {
      if (on === value) return;
      on = value;
      round++;
      if (on) {
        selected = latestSession()[0];
        place(1, 0, 0);
        draw();
        $('cullStrip').scrollLeft = 0;
        develop();
      } else {
        for (const u of big.values()) URL.revokeObjectURL(u);
        big.clear();
        $('big').removeAttribute('src');
      }
    },
    // Có ảnh mới ghi xong thì vẽ lại và tráng thêm.
    refresh() { draw(); if (on) develop(); },
  };
}
