// Biến thông số kiểu Lightroom thành bảng màu 3D (LUT).
// Đây là mô phỏng gần đúng: preset gốc dành cho ảnh RAW, còn camera web cho ảnh đã
// xử lý sẵn, nên các hệ số bên dưới nhẹ tay hơn Lightroom để tránh cháy sáng.
export const LUT_SIZE = 33;

const BAND_CENTERS = [0, 30, 60, 120, 180, 240, 270, 300, 360];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const toLinear = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = v => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

// Nội suy bậc ba đơn điệu (Fritsch–Carlson), không bị vọt quá điểm neo.
function monotoneCurve(points) {
  const xs = points.map(p => p[0] / 255), ys = points.map(p => p[1] / 255);
  const n = xs.length;
  const d = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  const m = [d[0]];
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  m.push(d[n - 2]);
  return x => {
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = clamp((x - xs[i]) / h), t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i]
      + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

function toneFunction(f) {
  const { highlights = 0, shadows = 0, whites = 0, blacks = 0, contrast = 0, dehaze = 0 } = f;
  // Preset gốc hạ điểm trắng xuống 235; ảnh điện thoại sẽ bị xám nên chỉ hạ một nửa.
  const point = f.curve
    ? monotoneCurve(f.curve.map(([x, y]) => (x === 255 ? [x, (y + 255) / 2] : [x, y])))
    : x => x;
  const tone = x => {
    let y = x;
    y += (shadows / 100) * 0.15 * 6.75 * x * (1 - x) ** 2;
    y += (highlights / 100) * 0.06 * 6.75 * x * x * (1 - x);
    y += (whites / 100) * 0.08 * x ** 3;
    y += (blacks / 100) * 0.07 * (1 - x) ** 5;
    y = clamp(y);
    y += ((contrast + dehaze) / 100) * 0.55 * (y - 0.5) * 4 * y * (1 - y);
    return clamp(point(clamp(y)));
  };
  // Tra bảng, đồng thời ép không giảm để không bao giờ bị đảo sáng tối.
  const N = 1024, table = new Float32Array(N + 1);
  for (let i = 0, prev = 0; i <= N; i++) table[i] = prev = Math.max(prev, tone(i / N));
  return x => {
    const p = clamp(x) * N, i = Math.min(N - 1, Math.floor(p));
    return table[i] + (table[i + 1] - table[i]) * (p - i);
  };
}

function bandValue(values, hue) {
  let i = 0;
  while (i < 7 && hue >= BAND_CENTERS[i + 1]) i++;
  const t = (hue - BAND_CENTERS[i]) / (BAND_CENTERS[i + 1] - BAND_CENTERS[i]);
  return values[i] * (1 - t) + values[(i + 1) % 8] * t;
}

function rgbToHsv(r, g, b) {
  const max = Math.max(r, g, b), c = max - Math.min(r, g, b);
  let h = 0;
  if (c > 1e-6) {
    if (max === r) h = ((g - b) / c + 6) % 6;
    else if (max === g) h = (b - r) / c + 2;
    else h = (r - g) / c + 4;
  }
  return [h * 60, max > 0 ? c / max : 0, max];
}

function hsvToRgb(h, s, v) {
  const k = n => (n + h / 60) % 6;
  const q = n => v - v * s * Math.max(0, Math.min(k(n), 4 - k(n), 1));
  return [q(5), q(3), q(1)];
}

// Màu nhuộm có độ sáng bằng 0: chỉ đổi sắc, không đổi sáng tối.
function tint([hue, sat]) {
  const c = hsvToRgb(((hue % 360) + 360) % 360, 1, 1), y = luma(...c);
  return c.map(v => (v - y) * (sat / 100) * 0.4);
}

export function makeColorTransform(f) {
  const tone = toneFunction(f);
  const gain = 2 ** ((f.exposure || 0));
  const warm = f.temp ? (f.temp - 5500) / 5500 : 0;
  const wb = [1 + warm * 0.9, 1, 1 - warm * 1.2];
  const grade = f.grade && {
    sh: tint(f.grade.sh || [0, 0]), mid: tint(f.grade.mid || [0, 0]), hi: tint(f.grade.hi || [0, 0]),
    pivot: 0.5 - (f.grade.balance || 0) / 400, width: 0.2 + f.grade.blend / 250,
  };
  const saturation = (f.saturation || 0) / 100, vibrance = (f.vibrance || 0) / 100;

  return (r, g, b) => {
    // Cân bằng trắng và phơi sáng, giữ nguyên điểm trắng.
    let c = [r, g, b].map((v, i) => {
      const x = toLinear(v) * wb[i];
      return toGamma(clamp((x * gain) / (1 + x * (gain - 1))));
    });

    // Tông sáng tối: nửa theo từng kênh, nửa theo độ sáng để giữ màu da.
    const y0 = luma(...c), k = y0 > 1e-4 ? tone(y0) / y0 : 0;
    const base = tone(0);
    c = c.map(v => 0.5 * tone(v) + 0.5 * (y0 > 0.02 ? Math.min(v * k, 1.2) : base));

    // Trộn màu HSL theo 8 dải.
    let y = luma(...c);
    const [h, s] = rgbToHsv(...c.map(v => Math.max(v, 0)));
    if (f.hue) {
      const shifted = hsvToRgb((h + bandValue(f.hue, h) * 0.3 + 360) % 360, s, Math.max(...c));
      const dy = y - luma(...shifted);
      c = shifted.map(v => v + dy);
    }
    let sat = 1 + saturation;
    if (f.sat) sat *= 1 + bandValue(f.sat, h) / 100;
    const skin = h > 5 && h < 50 ? 0.4 : 1;
    sat *= 1 + vibrance * (1 - s) * skin;
    c = c.map(v => y + (v - y) * Math.max(0, sat));
    if (f.lum) {
      const lift = (bandValue(f.lum, h) / 100) * 0.55 * Math.min(1, s * 1.6) * y * (1 - y);
      c = c.map(v => v + lift);
      y += lift;
    }

    if (grade) {
      const t = clamp((y - grade.pivot + grade.width) / (2 * grade.width));
      const hi = t * t * (3 - 2 * t), sh = 1 - hi, mid = 4 * y * (1 - y);
      // Trắng và đen tuyệt đối chỉ ám màu nhẹ.
      const keep = 0.25 + 0.75 * clamp(4 * y * (1 - y) * 1.5);
      c = c.map((v, i) => v + (sh * grade.sh[i] + hi * grade.hi[i] + mid * grade.mid[i]) * keep);
    }
    return c.map(v => clamp(v));
  };
}

export function buildLUT(f) {
  const N = LUT_SIZE, out = new Float32Array(N ** 3 * 4), fn = f && makeColorTransform(f);
  let p = 0;
  for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) {
    const c = [r / (N - 1), g / (N - 1), b / (N - 1)];
    out.set(fn ? fn(...c) : c, p);
    out[p + 3] = 1;
    p += 4;
  }
  return out;
}
