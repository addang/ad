import { photos } from './store.js';

const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};
const time = t => new Date(t).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
const day = t => {
  const d = new Date(t), today = new Date();
  if (d.toDateString() === today.toDateString()) return 'Hôm nay';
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

function picture(p, label, open) {
  const img = el('img', { alt: '', draggable: false });
  if (p.url) img.src = p.url;
  const b = el('button', { type: 'button', className: 'pic', onclick: () => open(p) }, img);
  b.setAttribute('aria-label', label);
  if (p.saved) b.append(el('span', { className: 'tag saved', textContent: 'Đã lưu' }));
  return b;
}

// actions: { open, keep, remove, clean, save }
export function renderGallery(root, actions) {
  const scroll = root.querySelector('.burst')?.scrollLeft || 0;
  root.textContent = '';
  if (!photos.length) {
    root.append(el('p', { className: 'empty', textContent: 'Chưa có ảnh nào. Ảnh chụp bằng Máy Film sẽ tự lưu ở đây.' }));
    return;
  }
  const list = latestSession(), kept = list.filter(p => p.kept), rest = list.filter(p => !p.kept), best = sharpest(list);

  const row = el('div', { className: 'burst' });
  list.forEach((p, i) => {
    const pic = picture(p, `Xem tấm ${i + 1}`, actions.open);
    if (p === best) pic.append(el('span', { className: 'tag best', textContent: 'Nét nhất' }));
    const keep = el('button', { type: 'button', className: 'key', textContent: 'Giữ', onclick: () => actions.keep(p) });
    keep.setAttribute('aria-pressed', !!p.kept);
    const card = el('div', { className: p.kept ? 'card kept' : 'card' }, pic,
      el('div', { className: 'pair' }, keep,
        el('button', { type: 'button', className: 'key', textContent: 'Xóa', onclick: () => actions.remove([p]) })));
    row.append(card);
  });
  const bar = el('div', { className: 'suggest' });
  if (kept.length && rest.length) {
    bar.append(el('button', { type: 'button', className: 'pill', textContent: `Giữ ${kept.length} tấm, xóa ${rest.length} tấm còn lại`, onclick: () => actions.clean(rest) }));
  } else if (rest.length > 1) {
    bar.append(el('p', { textContent: 'Bấm Giữ ở tấm đẹp nhất, app sẽ gợi ý xóa các tấm còn lại.' }));
  }
  const unsaved = (kept.length ? kept : rest.length === 1 ? rest : []).filter(p => !p.saved);
  if (unsaved.length) {
    bar.append(el('button', { type: 'button', className: rest.length && kept.length ? 'pill plain' : 'pill', textContent: `Lưu ${unsaved.length} ảnh vào app Ảnh`, onclick: () => actions.save(unsaved) }));
  }
  root.append(el('section', { className: 'latest' },
    el('h2', {}, 'Lượt chụp gần nhất', el('small', { textContent: `${list.length} ảnh, ${time(list[0].time)}` })), row, bar));
  row.scrollLeft = scroll;

  const older = photos.filter(p => p.session !== list[0].session).reverse();
  let grid, current;
  for (const p of older) {
    if (day(p.time) !== current) {
      current = day(p.time);
      const group = older.filter(q => day(q.time) === current && !q.saved);
      const h = el('h2', {}, current);
      if (group.length) h.append(el('button', { type: 'button', className: 'key', textContent: `Lưu ${Math.min(group.length, 10)} ảnh`, onclick: () => actions.save(group) }));
      grid = el('div', { className: 'grid' });
      root.append(el('section', {}, h, grid));
    }
    grid.append(picture(p, `Ảnh lúc ${time(p.time)}`, actions.open));
  }
}
