// Tiếng màn trập êm, tổng hợp sẵn một lần nên không cần file âm thanh.
const LENGTH = 0.2; // giây; ngắn để chụp liên tiếp không bị dính tiếng

export function shutterSamples(rate) {
  const out = new Float32Array(Math.round(rate * LENGTH));
  let seed = 7;
  const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };
  // Một tiếng "tục" mềm: vào nhẹ, thân ấm, chút hơi như gõ lên gỗ bọc da. Không có tiếng ngân kim loại.
  const tap = (at, gain, pitch, air) => {
    for (let i = Math.round(at * rate); i < out.length; i++) {
      const t = i / rate - at, w = 2 * Math.PI * pitch * t;
      out[i] += gain * (1 - Math.exp(-t / 0.0015)) * (
        Math.sin(w) * Math.exp(-t / 0.018) + 0.45 * Math.sin(w * 1.83) * Math.exp(-t / 0.011)
        + air * noise() * Math.exp(-t / 0.009));
    }
  };
  tap(0, 0.6, 520, 0.9);
  tap(0.062, 1, 390, 0.7);
  // Lọc bớt âm chói phía trên khoảng 1,8 kHz.
  const k = 1 - Math.exp(-2 * Math.PI * 1800 / rate);
  let a = 0, b = 0, peak = 0;
  for (let i = 0; i < out.length; i++) {
    a += (out[i] - a) * k;
    b += (a - b) * k;
    out[i] = b;
    peak = Math.max(peak, Math.abs(b));
  }
  const fade = rate * 0.03;
  for (let i = 0; i < out.length; i++) out[i] *= 0.45 / peak * Math.min(1, (out.length - i) / fade);
  return out;
}

let ctx = null, buffer = null, waiting = -1e9;

function prepare() {
  if (ctx) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  try { navigator.audioSession.type = 'ambient'; } catch { /* máy cũ; mục đích là không ngắt nhạc đang nghe */ }
  ctx = new Audio({ latencyHint: 'interactive' });
  const samples = shutterSamples(ctx.sampleRate);
  buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
  buffer.getChannelData(0).set(samples);
}

function start() {
  const node = ctx.createBufferSource();
  node.buffer = buffer;
  node.playbackRate.value = 0.97 + Math.random() * 0.06; // mỗi tấm hơi khác nhau cho tự nhiên
  node.connect(ctx.destination);
  node.start();
}

export function playShutter() {
  try {
    prepare();
    if (!ctx) return;
    if (ctx.state === 'running') start(); else waiting = performance.now();
  } catch (e) {
    console.error(e);
  }
}

// iOS chỉ mở tiếng khi nhấc ngón tay. Nếu lần chạm đầu tiên là nút chụp thì phát bù ngay lúc đó.
function unlock() {
  try {
    prepare();
    if (!ctx || ctx.state === 'running') return;
    ctx.resume().then(() => {
      if (performance.now() - waiting < 700) start();
      waiting = -1e9;
    }, () => {});
  } catch (e) {
    console.error(e);
  }
}
for (const ev of ['pointerup', 'touchend', 'click']) addEventListener(ev, unlock, { capture: true, passive: true });
