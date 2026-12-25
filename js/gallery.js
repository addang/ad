import { photos } from './store.js';

const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};
export const timeText = t => new Date(t).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
const day = t => {
  const d = new Date(t);
  if (d.toDateString() === new Date().toDateString()) return 'Hôm nay';
  return d.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric' });
};

export const latestSession = () => {
  const last = photos.at(-1);
  return last ? photos.filter(p => p.session === last.session) : [];
};

// Chỉ gợi ý "Nét nhất" khi có tấm nét hơn hẳn mặt bằng chung của lượt chụp.
export function sharpest(list) {
  if (list.length < 2 || list.some(p => p.sharp === undefined)) return null;
  const sorted = [...list].sort((a, b) => b.sharp - a.sharp);
  const median = sorted[Math.floor(sorted.length / 2)].sharp;
  return sorted[0].sharp > median * 1.08 ? sorted[0] : null;
}

// Lưới tất cả ảnh, mới nhất ở trên, gom theo ngày. actions: { open, save, packs }
export function renderGallery(root, actions) {
  root.textContent = '';
  const packs = el('button', { type: 'button', className: 'packs', textContent: 'Nạp bộ filter', onclick: actions.packs });
  if (!photos.length) {
    root.append(el('p', { className: 'empty', textContent: 'Chưa có ảnh nào. Ảnh chụp bằng Linh Đi Cafe sẽ tự lưu ở đây.' }), packs);
    return;
  }
  const list = [...photos].reverse();
  let grid, current;
  for (const p of list) {
    if (day(p.time) !== current) {
      current = day(p.time);
      const group = list.filter(q => day(q.time) === current && !q.saved);
      const h = el('h2', {}, current);
      if (group.length) h.append(el('button', { type: 'button', className: 'key', textContent: `Lưu ${Math.min(group.length, 10)} ảnh vào máy`, onclick: () => actions.save(group) }));
      grid = el('div', { className: 'grid' });
      root.append(el('section', {}, h, grid));
    }
    const img = el('img', { alt: '', draggable: false });
    if (p.url) img.src = p.url;
    const b = el('button', { type: 'button', className: 'pic', onclick: () => actions.open(p) }, img);
    b.setAttribute('aria-label', `Ảnh lúc ${timeText(p.time)}`);
    if (p.saved) b.append(el('span', { className: 'tag', textContent: 'Đã lưu' }));
    grid.append(b);
  }
  root.append(packs);
}
