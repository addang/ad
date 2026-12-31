// Bàn cờ SVG: vẽ thế cờ, nhận nước đi (chạm, kéo, bàn phím), mũi tên, dấu nhắc.
const DARK = '#24454E';
const BOARD_LINES = (() => {
  let d = '', g = '', k = '';
  for (let r = 0; r < 10; r++) d += `M40 ${40 + r * 40}H360`;
  for (let c = 1; c < 8; c++) d += `M${40 + c * 40} 40V200M${40 + c * 40} 240V400`;
  for (const y of [40, 320]) g += `M160 ${y}L240 ${y + 80}M240 ${y}L160 ${y + 80}`;
  const mark = (x, y) => { for (const a of [-1, 1]) { if (x === 40 && a < 0 || x === 360 && a > 0) continue; for (const b of [-1, 1]) k += `M${x + a * 5} ${y + b * 1.6}H${x + a * 1.6}V${y + b * 5}`; } };
  for (const x of [80, 320]) for (const y of [120, 320]) mark(x, y);
  for (const x of [40, 120, 200, 280, 360]) for (const y of [160, 280]) mark(x, y);
  const w = [['M-145 -2C-127 -5 -118 -4 -108 0C-99 4 -94 8 -81 8C-70 8 -63 2 -52 2C-46 2 -44 5 -46 7C-47 8.4 -50 8 -50.4 6.1', '#87AA97', .75],
    ['M-130 -5.5C-112 -6 -107 -2 -96 2.7C-85 7.5 -78 6.8 -68 2.8C-61 0 -55 -1 -48 0C-39 1.7 -35 6.6 -27 6', '#B3C5B1', .6],
    ['M-112 -7C-98 -6.2 -94 1.4 -81 2C-73 2.6 -66 -3.2 -56 -3.6C-42 -4.2 -33 3.6 -23 3.3C-17 3.1 -13 .8 -8 1.1', '#CAAE90', .6],
    ['M-88 -2.4C-78 1.4 -71 -5.6 -61 -6.3C-52 -7.3 -46 -6.8 -40 -4.6', '#BFD8C6', .5], ['M-34 -2.6C-26 .4 -20 .4 -16 -.4', '#D2AA7A', .5]]
    .map(([p, c, s]) => `<path d="${p}" stroke="${c}" stroke-width="${s}"/>`).join('');
  return `<g fill="none"><rect x="37.4" y="37.4" width="325.2" height="365.2" stroke="#C57157" stroke-width=".4"/><rect x="38.75" y="38.75" width="322.5" height="362.5" stroke="${DARK}" stroke-width=".35"/>
<rect x="40" y="40" width="320" height="360" stroke="${DARK}" stroke-width="1.4"/><path d="${d}" stroke="${DARK}" stroke-width="1.12"/><path d="${g}" stroke="${DARK}" stroke-width=".97"/><path d="${k}" stroke="${DARK}" stroke-width=".8"/>
<g transform="translate(200 220)"><g transform="scale(1 -1)">${w}</g><g transform="scale(-1 1)">${w}</g></g></g>`;
})();
const PKEY = c => c ? (c & 8 ? ' kabnrcp'[c & 7] : ' KABNRCP'[c & 7]) : '';
// Khung luôn dọc. Điện thoại xoay ngang thì xoay bù theo góc máy; máy tính và máy tính bảng chỉ canh giữa khung.
let XOAY = 0;
function xep() {
  const o = screen.orientation, a = typeof window.orientation === 'number' ? window.orientation : o ? o.angle : 90, d = (a + 360) % 360;
  XOAY = innerWidth > innerHeight && innerHeight < 600 && matchMedia('(pointer: coarse)').matches && (d === 90 || d === 270) ? d : 0;
  const c = document.documentElement.classList; c.toggle('x90', XOAY === 90); c.toggle('x270', XOAY === 270);
}
for (const e of ['resize', 'orientationchange']) addEventListener(e, xep);
if (screen.orientation) { screen.orientation.addEventListener && screen.orientation.addEventListener('change', xep); try { screen.orientation.lock('portrait').catch(() => {}); } catch (e) {} } // khóa thật được thì càng tốt
xep();
// vị trí chạm trong phần tử, tính theo chiều của khung: [x, y, bề ngang]
function cham(el, e) {
  const r = el.getBoundingClientRect(), X = e.clientX, Y = e.clientY;
  return XOAY === 90 ? [r.bottom - Y, X - r.left, r.height] : XOAY === 270 ? [Y - r.top, r.right - X, r.height] : [X - r.left, Y - r.top, r.width];
}
// Trình duyệt không cuộn được khung đã xoay bằng ngón tay, nên lúc đó tự cuộn, có quán tính.
{
  let el = null, x0, y0, last, t, v = 0, on = false, raf = 0;
  addEventListener('touchstart', e => {
    cancelAnimationFrame(raf); el = null; const g = e.target;
    if (!XOAY || e.touches.length > 1 || g.closest('.ban.mo')) return;
    el = g.closest('dialog') || g.closest('#may'); x0 = last = e.touches[0].clientX; y0 = e.touches[0].clientY; t = e.timeStamp; v = 0; on = false;
  }, { passive: true });
  addEventListener('touchmove', e => {
    if (!el || !XOAY) return; const X = e.touches[0].clientX;
    if (!on) { if (Math.hypot(X - x0, e.touches[0].clientY - y0) < 8) return; on = true; last = X; }
    if (e.cancelable) e.preventDefault();
    const d = XOAY === 90 ? last - X : X - last, k = Math.max(1, e.timeStamp - t); el.scrollTop += d; v = .6 * v + .4 * d / k; last = X; t = e.timeStamp;
  }, { passive: false });
  const het = e => {
    const m = el; el = null; if (!m || !on || e.timeStamp - t > 80) return; let p = performance.now();
    const f = n => { const k = Math.min(40, n - p); p = n; m.scrollTop += v * k; v *= Math.pow(.996, k); if (Math.abs(v) > .03) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f);
  };
  addEventListener('touchend', het); addEventListener('touchcancel', het);
}
addEventListener('wheel', e => { if (!e.target.closest('#may, dialog')) document.getElementById('may').scrollTop += e.deltaMode ? e.deltaY * 20 : e.deltaY; }, { passive: true }); // lăn chuột ở vùng ngoài khung
const still = matchMedia('(prefers-reduced-motion: reduce)');

// Lưới 40 đơn vị được phóng lên trong khung để quân to, dễ chạm
const KX = 32, KY = 33.5, KS = 1.05;
class Board {
  // o: {input:true, onMove(m), numbers:bool, mini:bool}
  constructor(host, o = {}) {
    this.o = o; this.flip = false; this.sel = -1; this.can = null; this.lock = true; this.cur = 85; this.map = new Map(); this.p = null;
    host.innerHTML = `<svg class="ban${o.mini ? ' mini' : ''}" viewBox="3 2 394 444" ${o.mini ? 'aria-hidden="true"' : 'tabindex="0" role="application" aria-label="Bàn cờ. Phím mũi tên để di chuyển, Enter để chọn quân và đi."'}><defs>${o.mini ? '' : PIECE_DEFS}</defs>
<g class="so"></g><image href="img/khung.webp" width="400" height="448" preserveAspectRatio="none"/><g transform="translate(${KX} ${KY}) scale(${KS}) translate(-40 -40)">${BOARD_LINES}<g class="duoi"></g><g class="quan"></g><g class="tren"></g></g></svg>`;
    this.svg = host.firstElementChild; const q = c => this.svg.querySelector(c); this.gN = q('.so'); this.gU = q('.duoi'); this.gP = q('.quan'); this.gT = q('.tren'); this.arrows = []; this.marks = []; this.last = 0;
    if (!o.mini) this.bind(); this.nums(o.numbers !== false && !o.mini);
  }
  xy(q) { let r = q / 9 | 0, c = q % 9; if (this.flip) { r = 9 - r; c = 8 - c; } return [40 + c * 40, 40 + r * 40]; }
  sq(x, y) { let c = Math.round((x - 40) / 40), r = Math.round((y - 40) / 40); if (c < 0 || c > 8 || r < 0 || r > 9) return -1; if (this.flip) { r = 9 - r; c = 8 - c; } return r * 9 + c; }
  // Ô người chơi muốn chạm: chạm lệch vẫn bắt vào quân của mình hoặc ô đi được gần nhất
  near(x, y) {
    const q = this.sq(x, y), st = this.p.st, own = i => { const c = this.p.bd[i]; return c && c >> 3 === st; }, go = i => this.sel >= 0 && this.moves.includes(this.sel << 7 | i);
    if (q >= 0 && (own(q) || go(q) || this.p.bd[q])) return q; let b = -1, bd = 99;
    for (let i = 0; i < 90; i++) { const g = go(i); if (!g && !own(i)) continue; const [a, c] = this.xy(i), d = Math.hypot(a - x, c - y); if (d < (g ? 27 : 32) && d < bd) { bd = d; b = i; } }
    return b < 0 ? q : b;
  }
  nums(on) {
    this.num = on; this.svg.setAttribute('viewBox', on ? '3 -12 394 472' : '3 2 394 444'); if (!on) { this.gN.innerHTML = ''; return; }
    let t = '<rect y="-12" width="400" height="472" fill="#03405c"/>';
    for (let c = 0; c < 9; c++) { const x = KX + c * 40 * KS; t += `<text x="${x}" y="-1.8">${c + 1}</text><text x="${x}" y="457.4">${9 - c}</text>`; }
    this.gN.innerHTML = t;
  }
  // Vẽ thế cờ p. anim: nước vừa đi (để trượt quân)
  set(p, o = {}) {
    this.p = p; this.sel = -1; if (o.last !== undefined) this.last = o.last; const m = o.anim, keep = new Map();
    if (m && this.map.has(m >> 7) && !still.matches) {
      const g = this.map.get(m >> 7), v = this.map.get(m & 127); if (v) { v.classList.add('an'); setTimeout(() => v.remove(), 190); this.map.delete(m & 127); }
      this.map.delete(m >> 7); this.map.set(m & 127, g); this.gP.append(g);
    }
    for (let q = 0; q < 90; q++) {
      const k = PKEY(p.bd[q]); let g = this.map.get(q); if (g && g.dataset.k !== k) { g.remove(); g = null; } if (!k) { if (g) g.remove(); continue; }
      if (!g) { g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.dataset.k = k; g.innerHTML = pieceSVG(k, !this.o.mini); g.setAttribute('class', 'q'); this.gP.append(g); }
      const [x, y] = this.xy(q); g.style.transform = `translate(${x}px,${y}px)`; g.classList.remove('chon'); keep.set(q, g);
    }
    for (const [q, g] of this.map) if (keep.get(q) !== g) g.remove(); this.map = keep;
    const sort = () => { [...this.map].sort((a, b) => this.xy(a[0])[1] - this.xy(b[0])[1]).forEach(([, g]) => this.gP.append(g)); };
    if (!m) sort(); else { clearTimeout(this.ts); this.ts = setTimeout(sort, 260); }
    this.draw();
  }
  draw() {
    const p = this.p; let u = '', t = ''; if (!p) return;
    const corner = (q, c, w = 1.6) => { const [x, y] = this.xy(q), a = 19, b = 12; let d = ''; for (const i of [-1, 1]) for (const j of [-1, 1]) d += `M${x + i * a} ${y + j * b}V${y + j * a}H${x + i * b}`; return `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`; };
    if (this.last) { u += corner(this.last >> 7, '#2f8577'); t += corner(this.last & 127, '#2f8577', 2); }
    if (!this.o.mini) for (const s of [0, 1]) if (p.check(s)) { const [x, y] = this.xy(p.pp[s * 16]); u += `<circle class="chieu" cx="${x}" cy="${y + 1.5}" r="24"/>`; }
    for (const a of this.marks) t += corner(a.q, a.c || '#d9534a', 2.2);
    if (this.sel >= 0) {
      const [x, y] = this.xy(this.sel); t += `<circle cx="${x}" cy="${y}" r="18.6" fill="none" stroke="#2f8577" stroke-width="2.2"/>`;
      for (const m of this.moves) if (m >> 7 === this.sel) { const [a, b] = this.xy(m & 127); t += p.bd[m & 127] ? `<circle cx="${a}" cy="${b}" r="19" fill="none" stroke="#d9534a" stroke-width="2.4"/>` : `<circle cx="${a}" cy="${b}" r="6" fill="#2f8577" stroke="#fff6e6" stroke-width="1.5"/>`; }
    }
    if (this.kb && !this.lock) { const [x, y] = this.xy(this.cur); t += `<rect x="${x - 20}" y="${y - 20}" width="40" height="40" rx="6" fill="none" stroke="#03405c" stroke-width="2" stroke-dasharray="4 3"/>`; }
    for (const a of this.arrows) {
      const [x0, y0] = this.xy(a.m >> 7), [x1, y1] = this.xy(a.m & 127), l = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / l, uy = (y1 - y0) / l, c = { ok: '#2f8577', bad: '#c62f2f', gold: '#c07a12' }[a.c || 'ok'];
      const i = l < 60 ? 3 : 14, j = l < 60 ? 5 : 13, sx = x0 + ux * i, sy = y0 + uy * i, ex = x1 - ux * j, ey = y1 - uy * j, bx = ex - ux * 13, by = ey - uy * 13, n = 9.5, w = 3.1;
      t += `<path class="ten" d="M${sx - uy * w} ${sy + ux * w}L${bx - uy * w} ${by + ux * w}L${bx - uy * n} ${by + ux * n}L${ex} ${ey}L${bx + uy * n} ${by - ux * n}L${bx + uy * w} ${by - ux * w}L${sx + uy * w} ${sy - ux * w}Z" fill="${c}" stroke="#fff6e6" stroke-width="1.2" stroke-linejoin="round"/>`;
    }
    this.gU.innerHTML = u; this.gT.innerHTML = t;
  }
  show(arrows = [], marks = []) { this.arrows = arrows; this.marks = marks; this.draw(); }
  // Cho phép đi: bên đang tới lượt
  open(on = true) { this.lock = !on; this.sel = -1; this.moves = on ? this.p.legal() : []; this.svg.classList.toggle('mo', on); this.draw(); }
  pick(q) {
    if (q < 0) { this.sel = -1; return this.draw(); }
    if (this.sel >= 0 && q !== this.sel) { const m = this.sel << 7 | q; if (this.moves.includes(m)) { this.sel = -1; this.o.onMove(m); return true; } }
    const c = this.p.bd[q], mine = c && c >> 3 === this.p.st;
    if (mine) { this.sel = q === this.sel && !this.drag ? -1 : q; if (this.sel >= 0 && !this.moves.some(m => m >> 7 === q)) this.o.onStuck && this.o.onStuck(q); }
    else { if (this.sel >= 0 && this.o.onIllegal) this.o.onIllegal(this.sel << 7 | q); this.sel = -1; }
    this.draw();
  }
  bind() {
    const s = this.svg, pt = e => { const [a, b, w] = cham(s, e), k = 394 / w; return [(a * k + 3 - KX) / KS + 40, (b * k + (this.num ? -12 : 2) - KY) / KS + 40]; };
    let d = null;
    s.addEventListener('pointerdown', e => {
      if (e.button) return; this.kb = false; s.classList.add('cham'); if (this.lock) { this.o.onLocked && this.o.onLocked(); return; }
      const [x, y] = pt(e), q = this.near(x, y); if (q < 0) return; const c = this.p.bd[q], mine = c && c >> 3 === this.p.st, was = this.sel === q;
      if (mine) { d = { q, x, y, was, g: this.map.get(q), on: false, id: e.pointerId }; if (!was) this.pick(q); } else this.pick(q);
    });
    s.addEventListener('pointermove', e => {
      if (!d) return; const [x, y] = pt(e); if (!d.on && Math.hypot(x - d.x, y - d.y) > 12) { d.on = true; try { s.setPointerCapture(d.id); } catch (_) {} if (this.sel !== d.q) { this.sel = d.q; this.draw(); } d.g.classList.add('keo'); this.gP.append(d.g); }
      if (d.on) { e.preventDefault(); d.g.style.transform = `translate(${x}px,${y - (e.pointerType === 'touch' ? 26 : 0)}px) scale(1.12)`; }
    });
    const up = e => {
      if (!d) return; const a = d; d = null; if (!a.on) { if (a.was) { this.sel = -1; this.draw(); } return; }
      a.g.classList.remove('keo'); const [x, y] = pt(e), q = this.sq(x, y - (e.pointerType === 'touch' ? 12 : 0)), m = a.q << 7 | q;
      if (e.type === 'pointerup' && q >= 0 && this.moves.includes(m)) { this.sel = -1; const [X1, Y1] = this.xy(q); a.g.style.transform = `translate(${X1}px,${Y1}px)`; this.o.onMove(m); }
      else { const [X1, Y1] = this.xy(a.q); a.g.style.transform = `translate(${X1}px,${Y1}px)`; this.draw(); }
    };
    s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up);
    s.addEventListener('keydown', e => { s.classList.remove('cham');
      const k = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (this.lock) return;
      if (k) { e.preventDefault(); this.kb = true; const v = this.flip ? -k : k, n = this.cur + v; if (n >= 0 && n < 90 && (Math.abs(k) === 9 || (n / 9 | 0) === (this.cur / 9 | 0))) this.cur = n; this.draw(); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.kb = true; this.pick(this.cur); } else if (e.key === 'Escape') this.pick(-1);
    });
  }
}
