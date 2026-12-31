// Luật cờ tướng, ký hiệu nước đi tiếng Việt và máy tính nước (alpha-beta).
// Chạy được ở cả trang, web worker và node (không phụ thuộc gì).
(function (root) {
'use strict';
const K = 1, A = 2, B = 3, N = 4, R = 5, C = 6, P = 7;
const LET = ' KABNRCP', MATE = 30000, WIN = 29000;
const NAME = ['', 'Tướng', 'Sĩ', 'Tượng', 'Mã', 'Xe', 'Pháo', 'Tốt'];
const mv = (f, t) => f << 7 | t, from = m => m >> 7, to = m => m & 127;

// ---------- Bảng nước đi tính sẵn ----------
const RAY = [], KM = [[], []], AM = [[], []], BM = [[], []], NM = [], NA = [], PM = [[], []];
const inP = (s, r, c) => c > 2 && c < 6 && (s ? r >= 0 && r < 3 : r > 6 && r < 10);
const on = (r, c) => r >= 0 && r < 10 && c >= 0 && c < 9;
for (let q = 0; q < 90; q++) NA.push([]);
for (let q = 0; q < 90; q++) {
  const r = q / 9 | 0, c = q % 9;
  RAY.push([[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dr, dc]) => {
    const l = []; for (let y = r + dr, x = c + dc; on(y, x); y += dr, x += dc) l.push(y * 9 + x); return l;
  }));
  const nm = [];
  for (const [dr, dc] of [[-2, -1], [-2, 1], [2, -1], [2, 1], [-1, -2], [1, -2], [-1, 2], [1, 2]]) {
    const y = r + dr, x = c + dc; if (!on(y, x)) continue;
    const leg = (r + (dr / 2 | 0)) * 9 + c + (dc / 2 | 0);
    nm.push(y * 9 + x, leg); NA[y * 9 + x].push(q, leg);
  }
  NM.push(nm);
  for (const s of [0, 1]) {
    const k = [], a = [], b = [], p = [];
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (inP(s, r + dr, c + dc)) k.push((r + dr) * 9 + c + dc);
    for (const [dr, dc] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) {
      if (inP(s, r + dr, c + dc)) a.push((r + dr) * 9 + c + dc);
      const y = r + 2 * dr, x = c + 2 * dc;
      if (on(y, x) && (s ? y < 5 : y > 4)) b.push(y * 9 + x, (r + dr) * 9 + c + dc);
    }
    const f = s ? 1 : -1; if (on(r + f, c)) p.push((r + f) * 9 + c);
    if (s ? r > 4 : r < 5) for (const d of [-1, 1]) if (on(r, c + d)) p.push(r * 9 + c + d);
    KM[s].push(k); AM[s].push(a); BM[s].push(b); PM[s].push(p);
  }
}

// ---------- Băm Zobrist ----------
let seed = 20260101;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
const Z1 = new Int32Array(16 * 90), Z2 = new Int32Array(16 * 90);
for (let i = 0; i < 1440; i++) { Z1[i] = rnd(); Z2[i] = rnd(); }
const ZS1 = rnd(), ZS2 = rnd();

// ---------- Giá trị quân + vị trí (bảng ở eval.js; đây là bản dự phòng) ----------
const MG = new Int16Array(16 * 90), EG = new Int16Array(16 * 90);
const PHW = [0, 0, 0, 2, 4, 2, 0].concat(0), PHMAX = 32;
const PH = [0, 0, 0, 0, 2, 4, 2, 0];
let TEMPO = 12;
function setEval(t) { // t.mg / t.eg: 8 mảng [loại][hàng*5+cột 0..4], nhìn từ phía Đỏ
  if (t.tempo != null) TEMPO = t.tempo;
  for (let ty = 1; ty < 8; ty++) for (let q = 0; q < 90; q++) {
    const r = q / 9 | 0, c = q % 9, x = c > 4 ? 8 - c : c;
    MG[ty * 90 + q] = t.mg[ty][r * 5 + x]; EG[ty * 90 + q] = t.eg[ty][r * 5 + x];
    MG[(ty | 8) * 90 + q] = -t.mg[ty][(9 - r) * 5 + x]; EG[(ty | 8) * 90 + q] = -t.eg[ty][(9 - r) * 5 + x];
  }
}
const VAL = [0, 0, 110, 120, 420, 950, 450, 100];
(function basic() {
  const t = []; for (let ty = 0; ty < 8; ty++) {
    const a = []; for (let r = 0; r < 10; r++) for (let c = 0; c < 5; c++) {
      let v = VAL[ty];
      if (ty === P) v = r > 4 ? 80 + (c === 4 ? 10 : 0) : 150 + 12 * c - (r === 0 ? 90 : 0) + (r < 4 ? 15 : 0);
      if (ty === N) v += 8 * Math.min(c, 3) - (r === 9 ? 40 : 0) + (r < 7 && r > 1 ? 20 : 0);
      if (ty === R) v += (r < 9 ? 15 : 0) + c * 3; if (ty === C) v += c * 5; if (ty === K) v = r === 9 ? 20 : r === 8 ? 0 : -20;
      a.push(v);
    } t.push(a);
  } setEval({ mg: t, eg: t });
})();

// ---------- Thế cờ ----------
const START = 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w';
class Pos {
  constructor(fen) {
    this.bd = new Uint8Array(90); this.sl = new Uint8Array(90); this.pp = new Int16Array(32);
    this.st = 0; this.h1 = 0; this.h2 = 0; this.mg = 0; this.eg = 0; this.ph = 0; this.n = 0;
    const X = 1200; this.sH1 = new Int32Array(X); this.sH2 = new Int32Array(X); this.sM = new Int32Array(X); this.sC = new Uint8Array(X);
    this.sS = new Uint8Array(X); this.sK = new Uint8Array(X); this.sMg = new Int32Array(X); this.sEg = new Int32Array(X); this.sP = new Int32Array(X);
    this.load(fen || START);
  }
  load(fen) {
    const [b, s] = fen.trim().split(/\s+/); this.bd.fill(0); this.pp.fill(-1); this.mg = this.eg = this.ph = this.h1 = this.h2 = this.n = 0;
    const cnt = [1, 17]; let q = 0;
    for (const ch of b) {
      if (ch === '/') continue;
      if (ch >= '1' && ch <= '9') { q += +ch; continue; }
      const u = ch.toUpperCase(), ty = u === 'E' ? B : u === 'H' ? N : LET.indexOf(u), sd = ch === u ? 0 : 1, pc = ty | sd << 3;
      const i = ty === K ? sd * 16 : cnt[sd]++;
      this.bd[q] = pc; this.sl[q] = i; this.pp[i] = q; const z = pc * 90 + q;
      this.h1 ^= Z1[z]; this.h2 ^= Z2[z]; this.mg += MG[z]; this.eg += EG[z]; this.ph += PH[ty]; q++;
    }
    this.st = s === 'b' ? 1 : 0; if (this.st) { this.h1 ^= ZS1; this.h2 ^= ZS2; }
    return this;
  }
  fen() {
    let s = ''; for (let r = 0; r < 10; r++) { let e = 0; for (let c = 0; c < 9; c++) { const p = this.bd[r * 9 + c]; if (!p) { e++; continue; } if (e) s += e, e = 0; s += p & 8 ? LET[p & 7].toLowerCase() : LET[p]; } if (e) s += e; if (r < 9) s += '/'; }
    return s + (this.st ? ' b' : ' w');
  }
  make(m) { // không kiểm tra luật
    const f = m >> 7, t = m & 127, bd = this.bd, pc = bd[f], cp = bd[t], i = this.n++;
    this.sH1[i] = this.h1; this.sH2[i] = this.h2; this.sM[i] = m; this.sC[i] = cp; this.sMg[i] = this.mg; this.sEg[i] = this.eg; this.sP[i] = this.ph;
    const zf = pc * 90 + f, zt = pc * 90 + t;
    let a = this.h1 ^ Z1[zf] ^ Z1[zt] ^ ZS1, b = this.h2 ^ Z2[zf] ^ Z2[zt] ^ ZS2;
    this.mg += MG[zt] - MG[zf]; this.eg += EG[zt] - EG[zf];
    if (cp) { const z = cp * 90 + t; a ^= Z1[z]; b ^= Z2[z]; this.mg -= MG[z]; this.eg -= EG[z]; this.ph -= PH[cp & 7]; this.sS[i] = this.sl[t]; this.pp[this.sl[t]] = -1; }
    this.h1 = a; this.h2 = b; bd[t] = pc; bd[f] = 0; const s = this.sl[f]; this.sl[t] = s; this.pp[s] = t; this.st ^= 1;
  }
  undo() {
    const i = --this.n, m = this.sM[i], f = m >> 7, t = m & 127, bd = this.bd, cp = this.sC[i];
    this.st ^= 1; bd[f] = bd[t]; const s = this.sl[t]; this.sl[f] = s; this.pp[s] = f; bd[t] = cp;
    if (cp) { this.sl[t] = this.sS[i]; this.pp[this.sS[i]] = t; }
    this.h1 = this.sH1[i]; this.h2 = this.sH2[i]; this.mg = this.sMg[i]; this.eg = this.sEg[i]; this.ph = this.sP[i]; return m;
  }
  pass() { const i = this.n++; this.sH1[i] = this.h1; this.sH2[i] = this.h2; this.sM[i] = 0; this.sC[i] = 255; this.sMg[i] = this.mg; this.sEg[i] = this.eg; this.sP[i] = this.ph; this.h1 ^= ZS1; this.h2 ^= ZS2; this.st ^= 1; }
  unpass() { this.n--; this.h1 = this.sH1[this.n]; this.h2 = this.sH2[this.n]; this.st ^= 1; }
  check(s) { // Tướng bên s có đang bị chiếu (kể cả lộ mặt Tướng)?
    const k = this.pp[s * 16]; return k < 0 ? true : this.hit(k, s ^ 1, true);
  }
  hit(q, by, king) { // ô q có bị bên by tấn công?
    const bd = this.bd, e = by << 3, ray = RAY[q];
    for (let d = 0; d < 4; d++) {
      const l = ray[d]; let i = 0; const L = l.length;
      while (i < L && !bd[l[i]]) i++;
      if (i === L) continue;
      const p = bd[l[i]];
      if ((p & 8) === e) {
        const t = p & 7; if (t === R) return true;
        if (t === K && (king ? d < 2 : i === 0 && KM[by][l[0]].includes(q))) return true;
        if (t === P && i === 0 && d !== (by ? 1 : 0) && (d < 2 || (by ? q > 44 : q < 45))) return true;
      }
      for (i++; i < L && !bd[l[i]]; i++);
      if (i < L && bd[l[i]] === (C | e)) return true;
    }
    const na = NA[q], n = N | e; for (let i = 0; i < na.length; i += 2) if (bd[na[i]] === n && !bd[na[i + 1]]) return true;
    if (!king) {
      const a = A | e, b = B | e, r = q / 9 | 0, c = q % 9;
      if (inP(by, r, c)) for (const x of AM[by][q]) if (bd[x] === a) return true;
      if (by ? r < 5 : r > 4) { const z = BM[by][q]; for (let i = 0; i < z.length; i += 2) if (bd[z[i]] === b && !bd[z[i + 1]]) return true; }
    }
    return false;
  }
  gen(out, o, caps) { // sinh nước giả hợp lệ vào out từ vị trí o, trả về vị trí cuối
    const bd = this.bd, s = this.st, me = s << 3, b0 = s * 16;
    for (let i = b0; i < b0 + 16; i++) {
      const f = this.pp[i]; if (f < 0) continue; const h = f << 7, ty = bd[f] & 7;
      if (ty === R || ty === C) {
        const ray = RAY[f];
        for (let d = 0; d < 4; d++) {
          const l = ray[d], L = l.length; let j = 0;
          for (; j < L; j++) { const t = l[j]; if (bd[t]) break; if (!caps) out[o++] = h | t; }
          if (j === L) continue;
          if (ty === R) { if ((bd[l[j]] & 8) !== me) out[o++] = h | l[j]; }
          else { for (j++; j < L && !bd[l[j]]; j++); if (j < L && (bd[l[j]] & 8) !== me) out[o++] = h | l[j]; }
        }
      } else if (ty === N || ty === B) {
        const l = ty === N ? NM[f] : BM[s][f];
        for (let j = 0; j < l.length; j += 2) if (!bd[l[j + 1]]) { const x = bd[l[j]]; if (x ? (x & 8) !== me : !caps) out[o++] = h | l[j]; }
      } else {
        const l = ty === K ? KM[s][f] : ty === A ? AM[s][f] : PM[s][f];
        for (let j = 0; j < l.length; j++) { const x = bd[l[j]]; if (x ? (x & 8) !== me : !caps) out[o++] = h | l[j]; }
      }
    }
    return o;
  }
  legal() { const l = []; this.gen(l, 0, false); return l.filter(m => this.ok(m)); }
  ok(m) { this.make(m); const c = this.check(this.st ^ 1); this.undo(); return !c; }
  over() { return this.legal().length === 0; }   // hết nước đi = thua
  // Lặp nước: 0 không lặp; 1 hoà; 2 bên đang đi thắng (đối phương chiếu dai); 3 bên đang đi thua
  rep(times) {
    let c = 0, me = true, op = true;
    for (let i = this.n - 1; i >= 0 && this.sC[i] === 0; i--) {
      // sK[i+1]: bên phải đi ở thế i+1 có bị chiếu không
      if ((this.n - 1 - i) & 1) op = op && !!this.sK[i + 1]; else me = me && !!this.sK[i + 1];
      if (!((this.n - i) & 1) && this.sH1[i] === this.h1 && this.sH2[i] === this.h2 && ++c >= times) return me === op ? 1 : me ? 2 : 3;
    }
    return 0;
  }
  mark() { this.sK[this.n] = this.check(this.st) ? 1 : 0; }
}

// ---------- Ký hiệu nước đi ----------
function vi(p, m) {
  const f = m >> 7, t = m & 127, pc = p.bd[f], ty = pc & 7, s = pc >> 3, r = f / 9 | 0, c = f % 9, y = t / 9 | 0, x = t % 9;
  const col = q => s ? q + 1 : 9 - q; let who = NAME[ty] + ' ' + col(c);
  if (ty === R || ty === N || ty === C || ty === P) {
    const same = []; for (let q = c; q < 90; q += 9) if (p.bd[q] === pc) same.push(q);
    if (same.length > 1) {
      if (s) same.reverse(); const i = same.indexOf(f), n = same.length;
      let two = 0; if (ty === P) for (let k = 0; k < 9; k++) if (k !== c) { let z = 0; for (let q = k; q < 90; q += 9) z += p.bd[q] === pc; if (z > 1) two = 1; }
      who = NAME[ty] + (n > 3 ? ' thứ ' + (i + 1) : i === 0 ? ' trước' : i === n - 1 ? ' sau' : ' giữa') + (two ? ' cột ' + col(c) : '');
    }
  }
  if (y === r) return who + ' bình ' + col(x);
  const fw = (y < r) !== !!s;
  return who + (fw ? ' tiến ' : ' lùi ') + (ty === N || ty === A || ty === B ? col(x) : Math.abs(y - r));
}
const uci = m => 'abcdefghi'[(m >> 7) % 9] + (9 - ((m >> 7) / 9 | 0)) + 'abcdefghi'[(m & 127) % 9] + (9 - ((m & 127) / 9 | 0));
const fromUci = u => mv((9 - +u[1]) * 9 + 'abcdefghi'.indexOf(u[0]), (9 - +u[3]) * 9 + 'abcdefghi'.indexOf(u[2]));

// ---------- Tìm kiếm ----------
const TB = 19, TS = 1 << TB, TM = TS - 1;
const tK = new Int32Array(TS), tMv = new Uint16Array(TS), tS = new Int16Array(TS), tD = new Int8Array(TS), tF = new Uint8Array(TS);
const MAXP = 64, ML = new Int32Array((MAXP + 4) * 130), SC = new Int32Array((MAXP + 4) * 130);
const HI = new Int32Array(2 * 16384), KL = new Int32Array((MAXP + 4) * 2), PV = new Int32Array((MAXP + 2) * (MAXP + 2)), PL = new Int32Array(MAXP + 2);
const now = () => Date.now();
let nodes = 0, end = 0, stop = false, LMR = new Uint8Array(64 * 64), rootSkip = null, rootOnly = null, rootBest = 0, maxNodes = 0;
for (let d = 1; d < 64; d++) for (let i = 1; i < 64; i++) LMR[d * 64 + i] = Math.max(0, Math.round(.5 + Math.log(d) * Math.log(i) / 2.3));
const QV = [0, 10000, 200, 200, 420, 950, 450, 120];

function evalu(p) {
  const h = Math.min(p.ph, PHMAX), v = (p.mg * h + p.eg * (PHMAX - h)) / PHMAX | 0;
  return (p.st ? -v : v) + TEMPO;
}
function qs(p, al, be, ply) {
  if (!(++nodes & 1023) && (now() > end || maxNodes && nodes > maxNodes)) { stop = true; return 0; }
  const chk = p.check(p.st); let best = -MATE + ply;
  if (ply >= MAXP - 1) return evalu(p);
  if (!chk) { best = evalu(p); if (best >= be) return best; if (best > al) al = best; }
  const o = ply * 130, e = p.gen(ML, o, !chk), bd = p.bd, op = p.st ^ 1, sv = best;
  for (let i = o; i < e; i++) { const m = ML[i], c = bd[m & 127]; SC[i] = c ? QV[c & 7] * 16 - QV[bd[m >> 7] & 7] : HI[(p.st << 14) | m] - 30000; }
  for (let i = o; i < e; i++) {
    let b = i; for (let j = i + 1; j < e; j++) if (SC[j] > SC[b]) b = j;
    const m = ML[b]; ML[b] = ML[i]; SC[b] = SC[i]; const t = m & 127, c = bd[t];
    if (!chk) {
      if (sv + QV[c & 7] + 160 <= al) continue;
      const a = bd[m >> 7] & 7; if (QV[a] > QV[c & 7] + 50 && p.hit(t, op, false)) continue;
    }
    p.make(m); if (p.check(p.st ^ 1)) { p.undo(); continue; }
    const v = -qs(p, -be, -al, ply + 1); p.undo(); if (stop) return 0;
    if (v > best) { best = v; if (v > al) { al = v; if (v >= be) break; } }
  }
  return best;
}
function ab(p, d, al, be, ply, nul) {
  PL[ply] = 0;
  if (ply) {
    const r = p.rep(1); if (r) return r === 1 ? 0 : r === 2 ? WIN - 500 - ply : -WIN + 500 + ply;
    if (al < -MATE + ply) al = -MATE + ply; if (be > MATE - ply - 1) be = MATE - ply - 1; if (al >= be) return al;
  }
  const chk = p.check(p.st); p.sK[p.n] = chk ? 1 : 0; if (chk && ply < 40) d++;
  if (d <= 0 || ply >= MAXP - 1) return qs(p, al, be, ply);
  if (!(++nodes & 1023) && (now() > end || maxNodes && nodes > maxNodes)) { stop = true; return 0; }
  const pvn = be - al > 1, ix = p.h1 & TM; let hm = 0;
  if (tK[ix] === p.h2 && tF[ix]) {
    hm = tMv[ix]; let s = tS[ix]; if (s > WIN) s -= ply; else if (s < -WIN) s += ply;
    if (ply && !pvn && tD[ix] >= d) { const f = tF[ix]; if (f === 3 || f === 1 && s >= be || f === 2 && s <= al) return s; }
  }
  const st = p.st, ev = chk ? 0 : evalu(p);
  if (!pvn && !chk && ply && be < WIN && be > -WIN) {
    if (d <= 3 && ev - 130 * d >= be) return ev;
    if (nul && d >= 3 && ev >= be && p.ph > 3) {
      p.pass(); p.sK[p.n] = 0; const v = -ab(p, d - 3 - (d > 6 ? 1 : 0), -be, -be + 1, ply + 1, false); p.unpass(); if (stop) return 0;
      if (v >= be && v < WIN) return v;
    }
  }
  if (!hm && d >= 5) d--;
  const o = ply * 130, e = p.gen(ML, o, false), bd = p.bd, k0 = KL[ply * 2], k1 = KL[ply * 2 + 1];
  for (let i = o; i < e; i++) {
    const m = ML[i], c = bd[m & 127];
    SC[i] = m === hm ? 1e9 : c ? 1e7 + QV[c & 7] * 16 - QV[bd[m >> 7] & 7] - (QV[bd[m >> 7] & 7] > QV[c & 7] + 60 && p.hit(m & 127, st ^ 1, false) ? 2e7 : 0) : m === k0 ? 9e6 : m === k1 ? 8e6 : HI[st << 14 | m];
  }
  let best = -MATE + ply, bm = 0, cnt = 0; const al0 = al;
  for (let i = o; i < e; i++) {
    let b = i; for (let j = i + 1; j < e; j++) if (SC[j] > SC[b]) b = j;
    const m = ML[b], sc = SC[b]; ML[b] = ML[i]; SC[b] = SC[i];
    if (!ply && (rootSkip && rootSkip.has(m) || rootOnly && !rootOnly.has(m))) continue;
    const quiet = !bd[m & 127];
    p.make(m); if (p.check(st)) { p.undo(); continue; } cnt++;
    let v;
    if (cnt === 1) v = -ab(p, d - 1, -be, -al, ply + 1, true);
    else {
      let r = 0; if (d >= 3 && cnt > 3 && !chk && (quiet || sc < 0) && sc < 8e6) { r = LMR[Math.min(d, 63) * 64 + Math.min(cnt, 63)]; if (pvn && r) r--; if (p.check(p.st)) r = 0; if (r > d - 2) r = d - 2; }
      else if (!pvn && d <= 2 && quiet && !chk && cnt > 8 && ev + 180 * d < al && al > -WIN && !p.check(p.st)) { p.undo(); continue; }
      v = -ab(p, d - 1 - r, -al - 1, -al, ply + 1, true);
      if (!stop && r && v > al) v = -ab(p, d - 1, -al - 1, -al, ply + 1, true);
      if (!stop && v > al && v < be) v = -ab(p, d - 1, -be, -al, ply + 1, true);
    }
    p.undo(); if (stop) return 0;
    if (v > best) {
      best = v; bm = m;
      if (v > al) {
        al = v; const w = MAXP + 2; PV[ply * w] = m; for (let j = 0; j < PL[ply + 1]; j++) PV[ply * w + j + 1] = PV[(ply + 1) * w + j]; PL[ply] = PL[ply + 1] + 1;
        if (!ply) rootBest = m;
        if (v >= be) {
          if (quiet) { if (k0 !== m) { KL[ply * 2 + 1] = k0; KL[ply * 2] = m; } const h = st << 14 | m; HI[h] += d * d; if (HI[h] > 4e6) for (let j = 0; j < HI.length; j++) HI[j] >>= 2; }
          break;
        }
      }
    }
  }
  if (!cnt) return -MATE + ply;
  if (!(rootSkip || rootOnly) || ply) {
    let s = best; if (s > WIN) s += ply; else if (s < -WIN) s -= ply;
    tK[ix] = p.h2; tMv[ix] = bm; tS[ix] = s; tD[ix] = d; tF[ix] = best >= be ? 1 : best > al0 ? 3 : 2;
  }
  return best;
}
// Tìm nước. o: {depth, ms, multi, only:[nước], nodes}. Trả về [{m, s, pv, d}] điểm theo bên đang đi.
function search(p, o) {
  o = o || {}; const D = Math.min(o.depth || 30, 40), res = []; const t0 = now();
  end = t0 + (o.ms || 1e9); maxNodes = o.nodes || 0; nodes = 0; stop = false; KL.fill(0); for (let i = 0; i < HI.length; i++) HI[i] >>= 3;
  rootOnly = o.only ? new Set(o.only) : null; const L = p.legal().filter(m => !rootOnly || rootOnly.has(m)), M = Math.min(o.multi || 1, L.length);
  if (!L.length) return []; let done = [], depth = 0; p.mark();
  for (let d = 1; d <= D; d++) {
    const cur = [], prev = done; rootSkip = null;
    for (let k = 0; k < M; k++) {
      rootSkip = cur.length ? new Set(cur.map(x => x.m)) : null;
      let a = -MATE, b = MATE, w = 40; const g = prev[k]; if (d > 3 && g && Math.abs(g.s) < WIN) { a = g.s - w; b = g.s + w; }
      let v; for (;;) { rootBest = 0; v = ab(p, d, a, b, 0, false); if (stop) break; if (v <= a && a > -MATE) { a = Math.max(-MATE, a - (w *= 4)); } else if (v >= b && b < MATE) { b = Math.min(MATE, b + (w *= 4)); } else break; }
      if (stop) break; cur.push({ m: PV[0], s: v, pv: Array.from(PV.subarray(0, PL[0])), d });
    }
    if (stop) { if (!done.length) done = cur; break; }
    cur.sort((x, y) => y.s - x.s); done = cur; depth = d;
    if (done[0].s > WIN && MATE - done[0].s <= d && M === 1) break;
    if (L.length === 1 && d >= 6) break;
    if (o.ms && now() - t0 > o.ms * .55) break;
  }
  rootSkip = rootOnly = null; if (!done.length) done = [{ m: L[0], s: 0, pv: [L[0]], d: 0 }]; done.nodes = nodes; done.depth = depth; return done;
}
const clear = () => { tF.fill(0); HI.fill(0); };
// Trao đổi quân trên một ô: bên đang đi được lợi bao nhiêu nếu bắt đầu bằng nước m
function see(p, m) {
  const t = m & 127, c = p.bd[t]; if (!c) return 0; p.make(m);
  let v = QV[c & 7]; const l = []; p.gen(l, 0, true); const r = l.filter(x => (x & 127) === t && p.ok(x)).sort((x, y) => QV[p.bd[x >> 7] & 7] - QV[p.bd[y >> 7] & 7]);
  if (r.length) v -= Math.max(0, see(p, r[0])); p.undo(); return v;
}
const api = { K, A, B, N, R, C, P, NAME, MATE, WIN, START, Pos, vi, uci, fromUci, mv, from, to, search, see, clear, setEval, evalu, QV, RAY, NM, NA };
if (typeof module !== 'undefined') module.exports = api; else root.XQ = api;
})(typeof self !== 'undefined' ? self : this);
