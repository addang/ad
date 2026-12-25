// Tạo ảnh cuối: cắt theo tỉ lệ, áp filter và in ngày.
export const RATIOS = { '3:4': 3 / 4, '1:1': 1, '9:16': 9 / 16, '4:3': 4 / 3, '16:9': 16 / 9 };
export const STAMP_SCALE = 0.04;

const pad = n => String(n).padStart(2, '0');
export const dateText = d => `${pad(d.getDate())} ${pad(d.getMonth() + 1)} '${pad(d.getFullYear() % 100)}`;

function drawStamp(ctx, w, h, date) {
  const size = Math.min(w, h) * STAMP_SCALE;
  ctx.font = `700 ${size}px DSEG`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = '#ff8a3c';
  ctx.shadowColor = '#ff5a1f';
  ctx.shadowBlur = size * 0.35;
  ctx.fillText(dateText(date), w * 0.94, h * 0.95);
}

// maxSide: giới hạn cạnh dài. Không bao giờ phóng to quá ảnh gốc.
export function compose(renderer, shot, look, { ratio, date, maxSide }) {
  const w0 = Math.min(shot.w, shot.h * ratio), h0 = w0 / ratio;
  const k = Math.min(1, maxSide / Math.max(w0, h0));
  const out = document.createElement('canvas');
  const w = out.width = Math.max(2, Math.round(w0 * k)), h = out.height = Math.max(2, Math.round(h0 * k));
  if (!renderer.render(shot.src, shot.w, shot.h, w, h, look, shot.mirror)) throw new Error('render');
  const ctx = out.getContext('2d');
  ctx.drawImage(renderer.canvas, 0, 0);
  if (date) drawStamp(ctx, w, h, shot.date);
  return out;
}
