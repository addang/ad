// Huấn luyện viên: đọc thế cờ, giải thích vì sao một nước tốt hay dở, bằng lời người chơi hiểu được.
// Không tự tính nước sâu; nhận kết quả tính của engine rồi diễn giải.
(function (root) {
'use strict';
const X = root.XQ || require('./engine.js');
const { K, A, B, N, R, C, P, NAME, MATE, WIN, vi, from, to, see, QV } = X;
const low = s => !s ? '' : s[0].toLowerCase() + s.slice(1);
const win = s => 1 / (1 + Math.exp(-Math.max(-3000, Math.min(3000, s)) / 220));   // điểm -> khả năng thắng 0..1
const mateIn = s => s > WIN ? Math.ceil((MATE - s) / 2) : 0;                       // số nước để hết cờ, 0 nếu chưa
const colOf = (q, s) => s ? q % 9 + 1 : 9 - q % 9;
const name = (p, q) => {
  const c = p.bd[q], t = c & 7; if (!c) return ''; let n = 0; for (let i = 0; i < 90; i++) n += p.bd[i] === c;
  return NAME[t] + (n > 1 || t === P ? ' ở cột ' + colOf(q, c >> 3) : '');
};
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' và ' + a[a.length - 1];

// Các nước ăn quân có lời của bên s: [{m, g, v}] lớn trước. Thế có thể đang tới lượt bên kia.
function loot(p, s, min = 90) {
  const flip = p.st !== s; if (flip) { if (p.check(p.st)) return []; p.pass(); }
  const by = new Map(); for (const m of p.legal()) if (p.bd[to(m)]) { const g = see(p, m); if (g >= min && !(by.get(to(m))?.g >= g)) by.set(to(m), { m, g, v: to(m) }); }
  if (flip) p.unpass(); return [...by.values()].sort((a, b) => b.g - a.g);
}
// Bên s có dọa hết cờ ở nước sau không (thế đang tới lượt bên kia)
function mateThreat(p, s, depth = 3) {
  if (p.st === s || p.check(p.st)) return 0; p.pass(); const r = X.search(p, { depth, nodes: 60000 }); p.unpass();
  return r.length && r[0].s > WIN ? r[0].m : 0;
}
const mat = (p, s) => { let v = 0; for (let q = 0; q < 90; q++) { const c = p.bd[q]; if (c && (c & 7) !== K) v += (c >> 3 === s ? 1 : -1) * QV[c & 7]; } return v; };
const homeR = (p, s) => { const r = s ? 0 : 81, c = R | s << 3; return (p.bd[r] === c) + (p.bd[r + 8] === c); };

// Điểm hay của nước m (đi trong thế p). Trả về danh sách câu, quan trọng trước.
function good(p, m, o = {}) {
  const s = p.st, f = from(m), t = to(m), pc = p.bd[f], ty = pc & 7, cap = p.bd[t], out = [], ply = o.ply ?? 99;
  const r0 = f / 9 | 0, r1 = t / 9 | 0, fw = s ? r1 - r0 : r0 - r1, danger = loot(p, s ^ 1), had = loot(p, s).map(x => x.v);
  const g = cap ? see(p, m) : 0, vn = cap ? NAME[cap & 7] : '';
  const wasHit = danger.find(x => x.v === f);
  if (cap) {
    if (g >= QV[cap & 7] - 5) out.push('ăn không ' + vn);
    else if (g >= 90) out.push(`ăn ${vn}, đổi quân có lời`);
    else if (g > -60) out.push(ty === (cap & 7) ? `đổi ${vn}` : `đổi ${NAME[ty]} lấy ${vn}, ngang giá`);
    else out.push(`thí ${NAME[ty]} lấy ${vn}`);
  }
  p.make(m);
  if (!p.legal().length) { p.undo(); return ['hết cờ']; }
  const chk = p.check(p.st);
  if (chk) out.push(cap ? 'lại còn chiếu Tướng' : 'chiếu Tướng');
  const after = loot(p, s ^ 1);
  if (wasHit && !cap && !after.some(x => x.v === t)) out.push(`đưa ${NAME[ty]} ra khỏi chỗ bị dọa`);
  else { const sv = danger.find(x => x.v !== f && x.v !== t && !after.some(y => y.v === x.v)); if (sv && !chk && (ply > 20 || (p.bd[sv.v] & 7) !== P)) out.push('giữ được ' + name(p, sv.v)); }
  if (!chk) {
    const mt = o.deep === false ? 0 : mateThreat(p, s);
    if (mt) out.push('dọa hết cờ ở nước sau');
    const nw = loot(p, s, 150).filter(x => !had.includes(x.v));
    if (nw.length > 1) out.push('một nước dọa hai quân: ' + list(nw.slice(0, 2).map(x => name(p, x.v))));
    else if (nw.length) out.push('dọa ăn ' + name(p, nw[0].v));
  }
  if (!out.length || (out.length === 1 && ply < 24 && !cap && !chk)) {
    const start = s ? 0 : 9, c = t % 9;
    if (ply < 30 && ty === R && r0 === start && (f % 9 === 0 || f % 9 === 8)) out.push('đưa Xe ra sớm');
    else if (ply < 24 && ty === N && r0 === start) out.push(c === 0 || c === 8 ? 'đưa Mã ra biên, nhường đường cho quân khác' : 'lên Mã, vừa giữ Tốt giữa vừa mở đường cho Xe');
    else if (ply < 30 && ty === C && c === 4 && f % 9 !== 4) out.push('Pháo vào trung lộ, nhắm thẳng vào Tướng');
    else if (ply < 24 && ty === C && r0 === r1) out.push('chuyển Pháo, mở cột cho Xe');
    else if (ty === A || ty === B) out.push(c === 4 ? 'củng cố trước mặt Tướng' : 'chỉnh lại quân thủ');
    else if (ty === P && fw && (s ? r1 === 5 : r1 === 4)) out.push('Tốt qua sông, từ giờ đi ngang được');
    else if (ty === P && fw && ply < 30) out.push('mở đường cho Mã');
    else if (ty === R) { let k = 0; for (const l of X.RAY[t]) for (const q of l) { if (p.bd[q]) break; k++; } if (k > 11) out.push('Xe đứng chỗ thoáng, nhìn được cả cột lẫn hàng'); }
    else if (ty === N && fw > 0) out.push('đưa Mã tiến gần cung đối phương');
  }
  p.undo(); return out;
}

// Kể lại một chuỗi nước bằng ký hiệu
function line(p, ms, n = 5) {
  const o = []; let k = 0; for (const m of ms.slice(0, n)) { if (!p.ok(m)) break; o.push(vi(p, m)); p.make(m); k++; } while (k--) p.undo(); return o;
}
// Vì sao nước m dở. rep: chuỗi đối phương đáp lại, s: điểm sau nước đó, best: {m,s,pv}
function bad(p, m, r, best, o = {}) {
  const s = p.st, f = from(m), t = to(m), ty = p.bd[f] & 7, rep = r.pv.slice(1), m0 = mat(p, s);
  const bm = mateIn(best.s), gm = mateIn(r.s), dm = mateIn(-r.s), out = { kind: '', text: '', tip: '' };
  const danger = loot(p, s ^ 1), cap = p.bd[t];
  if (dm && !mateIn(-best.s)) {
    p.make(m); const l = line(p, rep, 5); p.undo(); out.kind = 'mate';
    out.text = dm <= 1 ? `Nước này để hở Tướng: đối phương đi ${l[0]} là hết cờ.` : `Nước này để đối phương vào đòn hết cờ trong ${dm} nước, bắt đầu bằng ${l[0]}.`;
    out.tip = 'Trước mỗi nước, hỏi một câu: nếu mình đi thế này, họ chiếu được ở đâu?'; return out;
  }
  if (bm && !gm) {
    out.kind = 'missmate'; out.text = bm === 1 ? 'Đang có nước hết cờ ngay mà bỏ qua.' : `Đang có đòn hết cờ trong ${bm} nước mà bỏ qua.`;
    out.tip = 'Khi Tướng đối phương hở, xét hết các nước chiếu trước rồi mới tính nước khác.'; return out;
  }
  // Mất quân ngay
  p.make(m); const a = rep[0], hit = a && p.bd[to(a)] ? { m: a, g: see(p, a), v: to(a) } : null, l = line(p, rep, 5);
  if (hit && hit.g >= 90 && best.s - r.s > 60) {
    const vt = p.bd[hit.v] & 7, vn = name(p, hit.v); out.kind = 'hang'; const how = `Đối phương đi ${l[0]}, `;
    const old = danger.find(x => x.v === hit.v);
    if (hit.v === t) { out.text = how + (cap ? `ăn lại ${NAME[vt]}, mình lỗ khi đổi quân.` : hit.g >= QV[vt] - 5 ? `ăn không ${NAME[vt]}.` : `mình lỗ khi đổi quân ở đó.`) + ` Ô vừa đi tới đang bị ${NAME[p.bd[from(a)] & 7]} ngắm.`; out.tip = 'Trước khi đặt quân xuống, xem ô đó có ai ngắm và có ai giữ không.'; }
    else if (old) { out.text = how + `mất ${vn}. Quân này đã bị dọa từ nước trước mà chưa cứu.`; out.tip = 'Sau mỗi nước của đối phương, tìm xem họ vừa dọa cái gì.'; }
    else { out.text = how + `mất ${vn}. ${NAME[ty]} vừa rời đi nên quân này không còn được che.`; out.tip = 'Trước khi nhấc một quân, xem nó đang giữ hoặc đang chắn cho quân nào.'; }
    p.undo(); return out;
  }
  // Mất quân sau vài nước
  let k = 0, lost = 0, at = 0; for (const x of rep.slice(0, 7)) { if (!p.ok(x)) break; p.make(x); k++; }
  while (k) { const d = m0 - mat(p, s); if (d >= 180 && d >= lost) { lost = d; at = k; } p.undo(); k--; }
  if (lost && best.s - r.s > 100) {
    p.undo(); p.make(m); const seq = line(p, rep, Math.min(at, 5)); p.undo(); out.kind = 'tactic';
    const w = lost >= 800 ? 'mất Xe' : lost >= 350 ? 'mất một quân lớn' : 'thiệt quân';
    out.text = `Đối phương có đòn: ${seq.join(', ')}. Kết quả là mình ${w}.`; out.tip = 'Các nước chiếu, ăn, dọa của đối phương phải được tính trước tiên.'; return out;
  }
  p.undo();
  const g = p.bd[to(best.m)] ? see(p, best.m) : 0;
  if (g >= 90) { out.kind = 'misscap'; out.text = `Bỏ lỡ quân đang ăn được: ${name(p, to(best.m))}.`; out.tip = 'Mỗi nước, liếc qua các quân đối phương không có ai giữ.'; return out; }
  const ply = o.ply ?? 99;
  if (ply < 24) {
    if (homeR(p, s) === 2 && ply >= 8) { out.kind = 'slow'; out.text = 'Cả hai Xe vẫn còn nằm góc trong khi đối phương đã ra quân.'; out.tip = 'Khai cuộc: ưu tiên đưa Xe ra cột thoáng, đừng đi một quân nhiều lần.'; return out; }
    if (ty === K) { out.kind = 'king'; out.text = 'Tướng rời chỗ quá sớm, Sĩ Tượng không còn che được.'; out.tip = 'Khai cuộc cứ để Tướng yên, lo ra quân.'; return out; }
    if (ty === P) { out.kind = 'slow'; out.text = 'Đẩy Tốt lúc này chậm một nhịp, quân lớn chưa ra hết.'; out.tip = 'Khai cuộc: mỗi nước nên đưa thêm một quân lớn vào trận.'; return out; }
  }
  if (danger.length && danger[0].g >= 150 && !cap) { out.kind = 'pass'; out.text = `Đối phương đang dọa ${name(p, danger[0].v)}, nước này chưa giải quyết.`; out.tip = 'Đỡ đòn trước, hoặc phản đòn mạnh hơn.'; return out; }
  p.make(m); const gw = rep[0] && p.ok(rep[0]) ? good(p, rep[0], { ply: ply + 1, deep: false }).slice(0, 2).join(', ') : ''; p.undo(); const ans = l[0] ? l[0] + (gw ? ' (' + gw + ')' : '') : '';
  out.kind = 'quiet'; out.text = win(best.s) - win(r.s) > .15 ? `Chưa mất quân, nhưng thế cờ xấu đi hẳn${ans ? ' sau khi đối phương đi ' + ans : ''}.` : `Không mất gì ngay, nhưng nhường thế chủ động${ans ? '. Đối phương đáp mạnh nhất bằng ' + ans : ''}.`;
  out.tip = 'Khi chưa có đòn, tìm quân đang đứng dở nhất và cải thiện nó.'; return out;
}

const GRADE = [
  { t: 'Nước hay nhất', c: 'best' }, { t: 'Nước tốt', c: 'good' }, { t: 'Chơi được', c: 'ok' },
  { t: 'Chưa chính xác', c: 'inac' }, { t: 'Sai lầm', c: 'mist' }, { t: 'Sai nặng', c: 'blun' }];
function level(m, r, best) {
  if (m === best.m) return 0;
  const bm = mateIn(best.s), gm = mateIn(r.s), d = win(best.s) - win(r.s);
  if (bm && gm) return gm <= bm ? 0 : 1;
  if (bm && !gm) return bm <= 2 ? (win(r.s) > .85 ? 3 : 5) : win(r.s) > .9 ? 2 : win(r.s) > .75 ? 3 : 4;
  if (mateIn(-r.s) && !mateIn(-best.s)) return mateIn(-r.s) > 4 && win(best.s) < .15 ? 3 : 5;
  if (best.s > 700 && r.s > 500) return d < .02 ? 1 : 2;
  return d < .025 ? 1 : d < .07 ? 2 : d < .15 ? 3 : d < .3 ? 4 : 5;
}
const cap1 = s => s ? s[0].toUpperCase() + s.slice(1) : s;
// Nhận xét đầy đủ một nước. r, best: {m,s,pv}. Trả về {g, title, text, tip, best:{vi,why}, loss, reply}
function review(p, m, r, best, o = {}) {
  const g = level(m, r, best), gd = good(p, m, o), res = { g, c: GRADE[g].c, title: GRADE[g].t, loss: Math.max(0, win(best.s) - win(r.s)), win: win(r.s), vi: vi(p, m), text: '', tip: '', best: null, reply: r.pv[1] || 0 };
  const mt = mateIn(r.s);
  if (g <= 2) {
    res.text = gd[0] === 'hết cờ' ? 'Hết cờ!' : gd.length ? cap1(gd.slice(0, 3).join(', ')) + '.' : g < 2 ? 'Giữ thế vững, không để lại chỗ yếu.' : 'Không sai, chỉ là chưa phải nước mạnh nhất.';
    if (mt > 1) res.text += ` Đang có đường hết cờ trong ${mt} nước.`;
    if (g === 2 && best.m !== m) { const w = good(p, best.m, o); res.best = { m: best.m, vi: vi(p, best.m), why: w.slice(0, 2).join(', ') }; }
  } else {
    const b = bad(p, m, r, best, o), w = good(p, best.m, o); res.text = b.text; res.tip = b.tip; res.kind = b.kind;
    res.best = { m: best.m, vi: vi(p, best.m), why: w.slice(0, 2).join(', ') };
  }
  return res;
}
// Máy vừa đi m (từ thế p): ý đồ là gì, mình cần để ý gì
function intent(p, m, o = {}) {
  const w = good(p, m, o), s = p.st; p.make(m); const d = p.check(p.st) ? [] : loot(p, s, 150), th = d.slice(0, 2).map(x => ({ n: name(p, x.v), q: x.v, m: x.m })); 
  const gift = loot(p, p.st, 200)[0]; const gf = gift ? { n: name(p, gift.v), q: gift.v } : null; p.undo();
  return { vi: vi(p, m), why: w.slice(0, 3).join(', '), threat: th, gift: gf };
}
// Gợi ý theo hai bậc: 1 chỉ hướng, 2 nói thẳng nước
function hint(p, best, o = {}) {
  const w = good(p, best.m, o), n = mateIn(best.s), t = p.bd[from(best.m)] & 7;
  const a = n ? `Có đòn hết cờ${n > 1 ? ' trong ' + n + ' nước' : ' ngay'}. Nhìn kỹ quân ${NAME[t]}.` : w.length ? `Có nước ${w[0]}. Thử nhìn quân ${NAME[t]}.` : `Quân ${NAME[t]} đang có chỗ đứng tốt hơn.`;
  return { a, b: `${vi(p, best.m)}${w.length ? ': ' + w.slice(0, 3).join(', ') : ''}.` };
}
// Chiếu mà chưa hết: đối phương còn đỡ được bằng gì
function escape(p, m) {
  p.make(m); const chk = p.check(p.st), l = p.legal(); let r = null;
  if (l.length) { const x = l.find(q => p.bd[to(q)]) || l.find(q => (p.bd[from(q)] & 7) === K) || l[0], k = p.bd[from(x)] & 7; r = { chk, m: x, vi: vi(p, x), how: p.bd[to(x)] ? 'ăn quân chiếu' : k === K ? 'né Tướng' : 'chèn quân đỡ' }; }
  p.undo(); return r;
}
const api = { win, mateIn, name, loot, good, bad, review, intent, hint, escape, line, level, GRADE, mat, cap1, low };
root.Coach = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
