// Tiếng màn trập máy film cơ, tổng hợp sẵn một lần nên không cần file âm thanh.
const LENGTH = 0.2; // giây; ngắn để chụp liên tiếp không bị dính tiếng

export function shutterSamples(rate) {
  const out = new Float32Array(Math.round(rate * LENGTH));
  let seed = 7;
  const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };
  // Một tiếng "tách": tiếng va kim loại, thân máy rung trầm và chút ngân lò xo.
  const click = (at, gain, body, bright, ring) => {
    let low = 0, lower = 0;
    for (let i = Math.round(at * rate); i < out.length; i++) {
      const t = i / rate - at, w = 2 * Math.PI * t;
      low += (noise() - low) * bright;
      lower += (low - lower) * 0.12;
      out[i] += gain * Math.min(1, t * 4000) * (
        1.5 * (low - lower) * Math.exp(-t / 0.006)
        + 0.55 * Math.sin(w * body * (1 + 0.5 * Math.exp(-t / 0.008))) * Math.exp(-t / 0.02)
        + ring * (Math.sin(w * 2350) + 0.6 * Math.sin(w * 3720) + 0.35 * Math.sin(w * 5480)) * Math.exp(-t / 0.013));
    }
  };
  click(0, 0.75, 190, 0.6, 0.1);       // gương lật lên
  click(0.022, 0.3, 320, 0.8, 0.07);   // màn trập mở
  click(0.078, 1, 145, 0.5, 0.08);     // màn trập đóng, gương hạ xuống
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  const fade = rate * 0.03;
  for (let i = 0; i < out.length; i++) out[i] *= 0.8 / peak * Math.min(1, (out.length - i) / fade);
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
