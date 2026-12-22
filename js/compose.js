// Ghép ảnh cuối: ảnh đơn, viền Polaroid, dải photobooth hoặc lưới 2x2.
export const RATIOS = { '3:4': 3 / 4, '1:1': 1, '9:16': 9 / 16, '4:3': 4 / 3 };

export const FRAMES = {
  none: { name: 'Không khung', count: 1 },
  polaroid: { name: 'Viền Polaroid', count: 1, ratio: 1 },
  strip: { name: 'Dải photobooth', count: 4, ratio: 4 / 3 },
  grid: { name: 'Lưới 4 ảnh', count: 4, ratio: 3 / 4 },
};

const PAPER = '#f8f5ee';
const pad = n => String(n).padStart(2, '0');
export const dateText = d => `'${pad(d.getFullYear() % 100)} ${pad(d.getMonth() + 1)} ${pad(d.getDate())}`;
export const STAMP_SCALE = 0.04;

function drawStamp(ctx, x, y, w, h, date) {
  const size = Math.min(w, h) * STAMP_SCALE;
  ctx.save();
  ctx.font = `700 ${size}px DSEG`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = '#ff8a3c';
  ctx.shadowColor = '#ff5a1f';
  ctx.shadowBlur = size * 0.35;
  ctx.fillText(dateText(date), x + w * 0.94, y + h * 0.95);
  ctx.restore();
}

// maxSide: giới hạn cạnh dài của mỗi ô ảnh. Không bao giờ phóng to quá ảnh gốc.
function cellSize(shot, ratio, maxSide) {
  let w = Math.min(shot.w, shot.h * ratio), h = w / ratio;
  const k = Math.min(1, maxSide / Math.max(w, h));
  return [Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k))];
}

export function compose(renderer, shots, look, { frame, ratio, date, maxSide }) {
  const type = FRAMES[frame], r = type.ratio || ratio;
  const many = type.count > 1;
  let [w, h] = cellSize(shots[0], r, many ? maxSide / 2 : maxSide);
  const m = Math.round(w * (many ? 0.05 : 0.065));
  const out = document.createElement('canvas');
  const cols = frame === 'grid' ? 2 : 1, rows = many ? shots.length / cols : 1;
  const bordered = frame !== 'none', edge = bordered ? m : 0;
  out.width = cols * w + (cols + 1) * edge;
  out.height = rows * h + (rows + 1) * edge + (bordered ? Math.round(w * (many ? 0.14 * cols : 0.17)) : 0);
  const ctx = out.getContext('2d');
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, out.width, out.height);
  shots.forEach((s, i) => {
    const x = edge + (i % cols) * (w + edge), y = edge + Math.floor(i / cols) * (h + edge);
    if (!renderer.render(s.src, s.w, s.h, w, h, { ...look, seed: 7 + i * 31 }, s.mirror)) throw new Error('render');
    ctx.drawImage(renderer.canvas, x, y);
    if (date && !many) drawStamp(ctx, x, y, w, h, s.date);
  });
  if (date && many) {
    const size = w * cols * 0.05;
    ctx.font = `700 ${size}px DSEG`;
    ctx.fillStyle = '#b9552a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const top = rows * (h + edge);
    ctx.fillText(dateText(shots[0].date), out.width / 2, top + (out.height - top) / 2);
  }
  return out;
}
