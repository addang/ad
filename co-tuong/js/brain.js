// Các việc cần tính: chấm nước, chọn nước cho máy, gợi ý. Dùng được trong worker lẫn trên trang.
(function (root) {
'use strict';
const X = root.XQ || require('./engine.js'), Co = root.Coach || require('./coach.js');
const pos = (fen, ms) => { const p = new X.Pos(fen); p.mark(); for (const m of ms || []) { p.make(m); p.mark(); } return p; };
// Cấp máy: d độ sâu, n nhiễu điểm, b xác suất đi ẩu, ms thời gian
const LV = [null, { d: 1, n: 150, b: .22 }, { d: 2, n: 110, b: .1 }, { d: 3, n: 75, b: .04 }, { d: 4, n: 45, b: 0 }, { d: 5, n: 25, b: 0 }, { d: 7, n: 10, b: 0, ms: 1500 }, { d: 10, n: 0, b: 0, ms: 1200 }, { d: 40, n: 0, b: 0, ms: 3000 }];
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.6;
function bot(p, lv, book) {
  if (book && book.length) return { m: X.fromUci(book[Math.random() * book.length | 0]), s: 0 };
  const L = LV[lv], legal = p.legal(); if (!legal.length) return null;
  if (L.b && Math.random() < L.b && !p.check(p.st)) { // đi ẩu nhưng không tự sát
    const l = legal.filter(m => { p.make(m); const r = X.search(p, { depth: 1 }); p.undo(); return !(r[0] && r[0].s > X.WIN); }), a = l.length ? l : legal, m = a[Math.random() * a.length | 0]; return { m, s: 0 };
  }
  const r = X.search(p, { depth: L.d, ms: L.ms || 2500, multi: L.n ? 8 : 1 });
  let b = r[0], bs = -1e9; if (L.n) for (const x of r) { const v = Math.max(-2500, Math.min(2500, x.s)) + (Math.abs(x.s) > X.WIN ? 1000 * Math.sign(x.s) : 0) + gauss() * L.n; if (v > bs) { bs = v; b = x; } }
  // Tránh lặp nước khi đang hơn
  if (r[0].s > 150 && lv > 3) { const ok = r.filter(x => { p.make(x.m); const z = p.rep(1); p.undo(); return !z; }); if (ok.length && !ok.includes(b)) b = ok[0]; else if (!ok.length && legal.length > 1) { const alt = legal.filter(m => { p.make(m); const z = p.rep(1); p.undo(); return !z; }); if (alt.length) { const q = X.search(p, { depth: L.d, ms: 800, only: alt }); if (q[0] && q[0].s > r[0].s - 200) b = q[0]; } } }
  return { m: b.m, s: b.s, d: r.depth };
}
const slim = x => ({ m: x.m, s: x.s, pv: x.pv.slice(0, 12) });
function judge(p, m, ms, depth, ply) {
  const a = X.search(p, { ms, depth: depth || 30, multi: 1 }), best = slim(a[0]); let r = best;
  if (best.m !== m) { const b = X.search(p, { ms: ms * 1.4, depth: Math.max(a.depth, 1), only: [m] }); r = slim(b[0]); if (r.s > best.s && !(Math.abs(best.s) > X.WIN)) best.s = r.s; }
  if (r.pv.length < 2) { p.make(m); const c = X.search(p, { ms: 120, depth: 8 }); if (c[0]) r = { ...r, pv: [m, ...c[0].pv.slice(0, 8)] }; p.undo(); }
  return { best, r, d: a.depth, rv: Co.review(p, m, r, best, { ply }) };
}
function run(d) {
  const p = pos(d.fen, d.ms), ply = d.ply ?? (d.ms || []).length;
  if (d.k === 'bot') { const r = bot(p, d.lv, d.book); if (r) r.it = Co.intent(p, r.m, { ply }); return r; }
  if (d.k === 'judge') return judge(p, d.m, d.t || 600, d.d, ply);
  if (d.k === 'think') { const r = X.search(p, { ms: d.t || 600, depth: d.d || 30, multi: 1 }); return { d: r.depth, best: r[0] ? slim(r[0]) : null }; }
  if (d.k === 'hint') { const r = X.search(p, { ms: d.t || 900 }), b = slim(r[0]); return { best: b, h: Co.hint(p, b, { ply }) }; }
  return null;
}
root.Brain = { run, pos, LV }; if (typeof module !== 'undefined') module.exports = root.Brain;
})(typeof self !== 'undefined' ? self : globalThis);
