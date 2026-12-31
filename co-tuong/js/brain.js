// Các việc cần tính: chấm nước, chọn nước cho máy, gợi ý. Dùng được trong worker lẫn trên trang.
(function (root) {
'use strict';
const X = root.XQ || require('./engine.js'), Co = root.Coach || require('./coach.js');
const pos = (fen, ms) => { const p = new X.Pos(fen); p.mark(); for (const m of ms || []) { p.make(m); p.mark(); } return p; };
// Cấp máy: d độ sâu, n nhiễu điểm, cap thua nước hay nhất tối đa bao nhiêu điểm (Tốt ~100, Mã/Pháo ~430), ms thời gian
const LV = [null, { d: 3, n: 45, cap: 110 }, { d: 4, n: 40, cap: 80 }, { d: 5, n: 28, cap: 55 }, { d: 6, n: 18, cap: 35 }, { d: 8, n: 8, cap: 18, ms: 1500 }, { d: 10, ms: 1300 }, { d: 14, ms: 2000 }, { d: 40, ms: 4500 }];
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.6;
function bot(p, lv, book) {
  if (book && book.length) return { m: X.fromUci(book[Math.random() * book.length | 0]), s: 0 };
  const L = LV[lv], legal = p.legal(); if (!legal.length) return null;
  const r = X.search(p, { depth: L.d, ms: L.ms || 2500, multi: L.n ? L.d < 7 ? 6 : 3 : 1 }); let b = r[0], bs = -1e9;
  if (L.n && r[0].s < X.WIN) { // chọn trong các nước gần hay nhất, tránh đi loanh quanh một quân
    const k = p.n, l1 = k > 1 ? p.sM[k - 2] : 0, same = m => l1 && X.from(m) === X.to(l1) && !p.bd[X.to(m)];
    for (const x of r) { if (x.s < r[0].s - L.cap) continue; const v = x.s + gauss() * L.n - (same(x.m) ? X.to(x.m) === X.from(l1) ? 60 : k < 24 ? 25 : 0 : 0); if (v > bs) { bs = v; b = x; } }
  }
  // Tránh lặp nước khi đang hơn
  if (r[0].s > 150 && lv > 1) { const ok = r.filter(x => { p.make(x.m); const z = p.rep(1); p.undo(); return !z; }); if (ok.length && !ok.includes(b)) b = ok[0]; else if (!ok.length && legal.length > 1) { const alt = legal.filter(m => { p.make(m); const z = p.rep(1); p.undo(); return !z; }); if (alt.length) { const q = X.search(p, { depth: L.d, ms: 800, only: alt }); if (q[0] && q[0].s > r[0].s - 200) b = q[0]; } } }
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
  if (d.k === 'hint') { // tìm nước rồi tự chấm lại như chấm nước của người chơi; tính sâu thấy kém thì đổi
    let b = slim(X.search(p, { ms: d.t || 900 })[0]), sw = 0;
    for (let i = 0; i < 2; i++) { const j = judge(p, b.m, d.j || 450, 0, ply); b = j.best.m === b.m ? j.best : j.best.s > j.r.s + 15 ? (sw++, j.best) : j.r; if (j.best.m === j.r.m || b === j.r) break; }
    return { best: b, sw, h: Co.hint(p, b, { ply }) };
  }
  return null;
}
root.Brain = { run, pos, LV }; if (typeof module !== 'undefined') module.exports = root.Brain;
})(typeof self !== 'undefined' ? self : globalThis);
