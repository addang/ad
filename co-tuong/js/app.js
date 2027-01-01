// Điều khiển: các trang, buổi học, ván đấu, ôn tập.
const X = XQ, D = DATA, S = () => Store.S, $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), DAY = 864e5, BEN = ['Đỏ', 'Đen'];
let wait = ms => new Promise(r => setTimeout(r, ms));
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const ic = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = { lui: ic('<path d="M15 5l-7 7 7 7"/>'), lat: ic('<path d="M7 4v15M4 7l3-3 3 3M17 20V5M14 17l3 3 3-3"/>'), cai: ic('<path d="M4 7h9M18 7h2M4 17h3M12 17h8"/><circle cx="15.5" cy="7" r="2.5"/><circle cx="9.5" cy="17" r="2.5"/>'),
  goi: ic('<path d="M9 18h6M10 21h4M8.5 15a6 6 0 1 1 7 0c-.6.5-.8 1-.8 1.8h-5.4c0-.8-.2-1.3-.8-1.8z"/>'), lai: ic('<path d="M5 9h9a5 5 0 0 1 0 10H9M5 9l4-4M5 9l4 4"/>'), giai: ic('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.6"/>'), thua: ic('<path d="M6 21V4h11l-2.5 4L17 12H6"/>'),
  nhac: ic('<path d="M9 18V5.5l11-2V16"/><ellipse cx="6.3" cy="18" rx="2.7" ry="2.3"/><ellipse cx="17.3" cy="16" rx="2.7" ry="2.3"/>'), cam: ic('<path d="M9 18V9M9 5.5l11-2V13"/><ellipse cx="6.3" cy="18" rx="2.7" ry="2.3"/><path d="M3.5 3.5l17 17"/>'),
  sach: ic('<path d="M12 6.5C10 5 7 4.5 3.5 4.5v13c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2v-13C17 4.5 14 5 12 6.5zM12 6.5v13"/>'), kiem: ic('<path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M14.5 6.5L18 3h3v3l-3.5 3.5M5 14l4 4M7 17l-3 3M3 19l2 2"/>'), on: ic('<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.3M3.5 3.8v4.5H8M12 7.5V12l3 2"/>'),
  xuong: ic('<path d="M5 9l7 7 7-7"/>'), len: ic('<path d="M5 15l7-7 7 7"/>'), ke: ic('<path d="M9 5l7 7-7 7"/>'), dau: ic('<path d="M18 5l-7 7 7 7M6 5v14"/>'), cuoi: ic('<path d="M6 5l7 7-7 7M18 5v14"/>'), v: ic('<path d="M5 12.5l4.5 4.5L19 7.5"/>') };
const disc = (k, dim) => `<svg viewBox="-20 -20 43 45" aria-hidden="true"${dim ? ' style="opacity:.55"' : ''}>${pieceSVG(k)}</svg>`;

// ---------- Máy tính nước ----------
let W = null, wid = 0; const wq = new Map();
try { W = new Worker('js/worker.js'); W.onmessage = e => { const f = wq.get(e.data.id); wq.delete(e.data.id); f && f(e.data.r); }; W.onerror = () => { W = null; const l = [...wq.values()]; wq.clear(); l.forEach(f => f({ err: 'worker' })); }; } catch (_) { W = null; }
async function ask(d) {
  if (W) { const r = await new Promise(f => { const id = ++wid; wq.set(id, f); W.postMessage({ ...d, id }); }); if (!r || !r.err) return r; if (r.err !== 'worker') console.error(r.err); }
  await wait(30); return Brain.run({ ...d, t: Math.min(d.t || 400, 400) });
}
// ---------- Âm thanh: tiếng gỗ khi đặt quân, chuông khi đúng, tiếng trầm khi sai ----------
let AC = null;
function audio() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state !== 'running') AC.resume(); } catch (_) {} return AC; }
for (const e of ['pointerup', 'click', 'keydown']) addEventListener(e, () => S().set.tieng && audio(), { passive: true }); // iPhone chỉ cho phát tiếng sau khi chạm
function tock(cap) {
  if (!S().set.tieng || !audio()) return; try {
    const n = AC.sampleRate * .09 | 0, b = AC.createBuffer(1, n, AC.sampleRate), a = b.getChannelData(0);
    for (let i = 0; i < n; i++) { const x = i / AC.sampleRate; a[i] = (Math.sin(6.283 * (cap ? 330 : 480) * x) * .6 + Math.sin(6.283 * (cap ? 870 : 1240) * x) * .3 + (Math.random() - .5) * .5 * Math.exp(-x * 500)) * Math.exp(-x * (cap ? 48 : 70)); }
    const s = AC.createBufferSource(), g = AC.createGain(); g.gain.value = .35; s.buffer = b; s.connect(g).connect(AC.destination); s.start();
  } catch (_) {}
}
// Mỗi nốt: [tần số, lúc bắt đầu, độ dài, âm lượng]
const NOTE = { dung: [[659, 0, .35, .2], [988, .1, .5, .2]], xong: [[523, 0, .3, .18], [659, .1, .3, .18], [784, .2, .35, .18], [1047, .3, .75, .2]], sai: [[233, 0, .2, .26], [165, .17, .42, .28]] };
function tune(ac, k, t) {
  for (const [f, at, len, v] of NOTE[k]) for (const [mul, vol] of k === 'sai' ? [[1, 1], [2, .5], [3, .3]] : [[1, 1], [2, .3], [3, .1]]) {
    const o = ac.createOscillator(), g = ac.createGain(), s = t + at; o.type = k === 'sai' ? 'triangle' : 'sine'; o.frequency.setValueAtTime(f * mul, s); if (k === 'sai') o.frequency.exponentialRampToValueAtTime(f * mul * .9, s + len);
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v * vol, s + .012); g.gain.exponentialRampToValueAtTime(.0005, s + len); o.connect(g).connect(ac.destination); o.start(s); o.stop(s + len + .02);
  }
}
// ---------- Nhạc nền: một trình phát duy nhất cho cả app nên đổi màn hình không ngắt ----------
const nen = new Audio(); nen.loop = true; nen.preload = 'auto'; nen.volume = .6; let nenCo = 0, nenHen = false; // nenCo: 0 chưa tải, 1 đang tải, 2 sẵn sàng
function veNhac() { const on = !nen.paused; document.querySelectorAll('.nhac').forEach(b => { if (b.dataset.on === String(on)) return; b.dataset.on = on; b.innerHTML = on ? IC.nhac : IC.cam; b.setAttribute('aria-label', on ? 'Tắt nhạc nền' : 'Bật nhạc nền'); }); }
async function taiNhac() { if (nenCo) return; nenCo = 1; try { const r = await fetch('nhac/nen.mp3'); if (!r.ok) throw 0; nen.src = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'audio/mpeg' })); nenCo = 2; if (nenHen) phatNhac(); } catch (_) { nenCo = 0; } }
function phatNhac() { if (!S().set.nen || document.hidden) return; nenHen = true; if (nenCo < 2) return taiNhac(); if (nen.paused) { const p = nen.play(); p && p.catch(() => {}); } }
nen.onplay = nen.onpause = veNhac;
addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('.nhac'); if (!b) return phatNhac(); // trình duyệt chỉ cho phát sau lần chạm đầu tiên
  const on = nen.paused; S().set.nen = on; S().set.t = Date.now(); Store.save(); if (on) phatNhac(); else { nenHen = false; nen.pause(); }
}, true);
addEventListener('touchend', e => { if (!(e.target.closest && e.target.closest('.nhac'))) phatNhac(); }, { capture: true, passive: true }); // chạm bàn cờ cũng tính
document.addEventListener('visibilitychange', () => { if (document.hidden) nen.pause(); else if (nenHen) phatNhac(); }); // cất app đi thì nhạc nghỉ
function chime(k) { if (S().set.tieng && audio()) try { tune(AC, k, AC.currentTime + .09); } catch (_) {} } // chờ một nhịp cho dứt tiếng đặt quân

// ---------- Màn chơi dùng chung ----------
let G = null; // buổi đang chơi: {k, fen, ms, p, side, ...}
const board = new Board($('#ban'), { onMove: m => G && G.go(m), onLocked: () => { if (G && G.retry && !G.busy) G.retry(); }, onIllegal: m => {
  const l = []; G.p.gen(l, 0, false); if (l.includes(m)) note(G.p.check(G.p.st) ? 'Tướng đang bị chiếu, phải đỡ đã.' : 'Đi vậy thì Tướng mình bị chiếu, không đi được.');
}, onStuck: () => note('Quân này hiện chưa có nước đi hợp lệ.') });
function note(t) { let e = $('#thay .luu'); if (!e) { e = document.createElement('p'); e.className = 'luu canhbao'; $('#thay').append(e); } e.textContent = t; }
function sync(anim) { board.set(G.p, { anim, last: G.ms.length ? G.ms[G.ms.length - 1] : 0 }); }
function push(m) { const cap = G.p.bd[m & 127]; G.p.make(m); G.p.mark(); G.ms.push(m); board.show(); sync(m); tock(cap); }
function rewind(n) { G.ms = G.ms.slice(0, n); G.p = Brain.pos(G.fen, G.ms); board.show(); sync(); }
function head(t, s) {
  $('#ten').textContent = t; $('#phu').textContent = s || '';
  const n = G ? G.k === 'rev' ? G.o.lv : G.goal ? 0 : G.lv || 0 : 0, d = $('#doi'); if (+d.dataset.n !== n) { d.dataset.n = n; d.innerHTML = n ? mat(n) : ''; }
}
// Mặt của máy theo cấp 1..8. Thiếu ảnh thì hiện quân cờ nằm sẵn bên dưới.
const mat = n => `<span class="mat">${disc('pnbacrkK'[n - 1])}<img src="img/cap/${+n}.webp" width="320" height="320" alt="" onerror="this.remove()"></span>`;
let btns = [], tools = [];
// o: {c, h, t, tip, best, may, warn, extra(html), btn:[[chữ, hàm, chính?]]}
function say(o) {
  btns = o.btn || []; const w = $('#thay');
  w.innerHTML = (o.top || '') + `<div class="${o.c || ''}"><h3>${esc(o.h)}</h3>${o.t ? `<p>${esc(o.t)}</p>` : ''}${o.best ? `<p>Nên đi <b>${esc(o.best.vi)}</b>${o.best.why ? ': ' + esc(o.best.why) : ''}.</p>` : ''}${o.extra || ''}${o.tip ? `<p class="khuyen">${esc(o.tip)}</p>` : ''}</div>` +
    (o.may ? `<div class="may"><b>Máy đi ${esc(o.may.vi)}</b>${o.may.why ? ': ' + esc(o.may.why) : ''}.${o.warn ? `<p class="canhbao">${esc(o.warn)}</p>` : ''}</div>` : '');
  $('#lua').innerHTML = btns.map((b, i) => `<button class="${b[2] ? 'chinh' : 'phu'}" data-i="${i}">${nhan(b[0])}</button>`).join(''); foot(); w.scrollTop = 0;
}
const foot = () => { $('#lua').hidden = !btns.length; $('#nut').hidden = !tools.length || !!btns.length; }; // có nút trả lời thì cất hàng công cụ, nhường chỗ cho chữ
$('#lua').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) btns[+b.dataset.i][1](); });
function bar(l) { tools = l; $('#nut').innerHTML = l.map((t, i) => `<button class="hang" data-i="${i}"${t[2] ? '' : ' disabled'}>${IC[t[0]]}${chu(t[1])}</button>`).join(''); foot(); }
$('#nut').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b && !(G && G.busy)) tools[+b.dataset.i][2](); });
function enter(g) { // mở màn chơi với buổi g
  G = g; G.ms = G.ms || []; G.p = Brain.pos(G.fen, G.ms); board.flip = !!G.side; board.map.forEach(x => x.remove()); board.map.clear(); board.nums(S().set.so); board.show(); sync(); board.open(false);
  $('#bia').hidden = $('#nha').hidden = true; $('#choi').hidden = false; $('#may').scrollTop = 0; if (location.hash !== '#m-choi') location.hash = 'm-choi';
}
const live = g => G === g && !$('#choi').hidden;
const good1 = (p, m, o) => { const l = Coach.good(p, m, o); return l[0] === 'hết cờ' ? 'Hết cờ!' : l.length ? Coach.cap1(l.slice(0, 3).join(', ')) + '.' : ''; };
function learned() { const d = today(); if (!S().days.includes(d)) S().days.push(d); }

// ---------- Giải thế ----------
const puzAsk = P => { const s = BEN[P.f.endsWith('b') ? 1 : 0], n = P.m.split(' ').length + 1 >> 1; return P.err ? 'Tìm nước tốt hơn' : P.x === 2 ? `${s} đi: ép tới hết cờ` : P.x ? `${s} đi: hết cờ ${n > 1 ? 'trong ' + n + ' nước' : 'ngay'}` : `${s} đi: giành ưu thế`; };
function puzzles(o) { // o: {t, items:[{id,P}], l: bài, quiet: giấu tên thế}
  const g = { k: 'puz', ...o, i: 0, clean: 0, seen: new Set() }; load(g, 0);
}
function load(g, i) {
  const { P } = g.items[i]; Object.assign(g, { i, P, fen: P.f, ms: [], side: P.f.endsWith('b') ? 1 : 0, sol: P.m.split(' ').map(X.fromUci), ply: 0, miss: 0, hint: 0, busy: false, retry: null, base: 0, go: puzGo });
  enter(g); head(g.t, `Thế ${i + 1} trên ${g.items.length}`);
  const c = D.CAT[P.c], tell = c && !g.quiet && !g.seen.has(P.c) && P.c !== 'luyen'; if (tell) g.seen.add(P.c);
  say(P.err ? { h: 'Tìm nước tốt hơn', t: `Ván trước bạn đi ${P.err.v} ở đây. ${P.err.x}` } : { h: puzAsk(P), t: tell ? `${c.t}. ${c.idea}` : g.quiet || !c ? 'Xét các nước chiếu trước, rồi tới nước ăn quân, rồi nước dọa.' : c.t + '.' });
  if (P.err && P.err.p) board.show([{ m: X.fromUci(P.err.p), c: 'bad' }]);
  bar([['goi', 'Gợi ý', puzHint], ['lai', 'Làm lại', () => { g.retry = null; g.ply = 0; rewind(0); turn(g); say({ h: puzAsk(g.P), t: 'Làm lại từ đầu thế này.' }); }], ['giai', 'Lời giải', showSol]]); turn(g);
}
function turn(g) { g.base = g.ms.length; g.retry = null; g.busy = false; board.open(true); }
// Bài học chỉ nhận đúng nước của lời giải. Nước khác: báo ngay, tự trả lại nước vừa đi, rồi mới nói vì sao.
async function puzGo(m) {
  const g = G, P = g.P; board.open(false); g.busy = true;
  const txt = good1(g.p, m, { deep: false }), before = g.ms.slice(), exp = g.sol[g.ply]; push(m);
  if (m === exp) {
    if (++g.ply >= g.sol.length) return solved(g, txt);
    chime('dung'); say({ c: 'good', h: 'Đúng rồi', t: txt }); await wait(650); if (!live(g)) return; push(g.sol[g.ply]); if (++g.ply >= g.sol.length) return solved(g, txt);
    say({ c: 'good', h: 'Đúng, tiếp đi', t: `${txt} ${BEN[g.side ^ 1]} đáp ${last(g)}.` }); return turn(g);
  }
  if (P.err) return errGo(g, m, before);
  const vi = last(g), het = !g.p.legal().length, alt = het || (P.a && P.a[g.ply] || '').split(' ').includes(X.uci(m));
  chime('sai'); if (!alt) g.miss++;
  say({ c: alt ? 'inac' : 'blun', h: alt ? 'Không phải nước của bài' : 'Sai rồi', t: `${vi} không đúng lời giải. Đang trả lại nước vừa đi.` });
  const [j] = await Promise.all([alt ? null : ask({ k: 'judge', fen: g.fen, ms: before, m, t: 350 }), wait(1000)]); if (!live(g)) return;
  rewind(before.length); turn(g); const w = alt ? { t: het ? 'Nước này cũng hết cờ, nhưng bài đang tập cách khác.' : 'Nước này cũng hay, nhưng bài đang tập cách khác.' } : why(g, m, before, j);
  say({ c: alt ? 'inac' : 'blun', h: `Đã trả lại ${vi}`, t: w.t, tip: g.miss > 1 ? 'Bí thì bấm Gợi ý.' : w.tip });
}
// Vì sao nước vừa trả lại không được
function why(g, m, before, j) {
  const rv = j.rv, foe = BEN[g.side ^ 1]; if (!g.P.x) return rv.g < 3 ? { t: 'Đi được, nhưng chưa phải nước mạnh nhất ở đây.' } : { t: rv.text, tip: rv.tip };
  if (Coach.mateIn(j.r.s)) return { t: 'Vẫn ép được hết cờ, nhưng không theo đòn của bài này.' };
  if (j.r.s > 400 || rv.g < 4 || rv.kind === 'missmate') { const e = Coach.escape(Brain.pos(g.fen, before), m); if (e) return { t: `${e.chk ? 'Chiếu được, nhưng' : 'Nước này chưa ép được:'} ${foe} còn ${e.chk ? `${e.how} được (${e.vi})` : `kịp đi ${e.vi}`}.`, tip: e.chk ? 'Trước khi chiếu, đếm xem Tướng còn ô nào để chạy và còn quân nào đỡ được.' : 'Nước dứt điểm thường là nước chiếu, hoặc nước dọa mà đối phương không kịp đỡ.' }; }
  return { t: rv.text, tip: rv.tip };
}
// Lỗi cũ từ ván của người chơi: nước nào đủ tốt cũng nhận
async function errGo(g, m, before) {
  say({ c: 'cho', h: 'Đang xem nước này' }); const j = await ask({ k: 'judge', fen: g.fen, ms: before, m, t: 600 }); if (!live(g)) return; const rv = j.rv;
  if (rv.g <= 1) return solved(g, rv.text);
  chime('sai'); g.miss++; g.retry = () => { rewind(before.length); say({ h: 'Tìm lại', t: g.miss > 1 ? 'Bí thì bấm Gợi ý.' : 'Quân nào chưa tham gia vào đòn?' }); turn(g); };
  if (rv.reply && rv.g > 2) board.show([{ m: rv.reply, c: 'bad' }]); g.busy = false;
  say({ c: rv.g === 2 ? 'inac' : 'blun', h: rv.g === 2 ? 'Chơi được, nhưng còn nước mạnh hơn' : 'Chưa đúng', t: rv.text, tip: rv.tip, btn: [['Thử lại', g.retry, 1], ['Xem lời giải', showSol]] });
}
// Câu kết khi đi hết lời giải mà chưa hết cờ: nói rõ đang hơn tới đâu
const gain = P => ` Chưa hết cờ. Bài này chỉ cần giành ưu thế, và ${BEN[P.f.endsWith('b') ? 1 : 0]} đang ${P.v >= 600 ? 'thắng rõ' : P.v >= 250 ? 'hơn rõ' : 'nhỉnh hơn'}.`;
const last = g => { const m = g.ms[g.ms.length - 1], p = Brain.pos(g.fen, g.ms.slice(0, -1)); return X.vi(p, m); };
function puzHint() {
  const g = G; if (g.retry) g.retry(); if (board.lock) return; g.hint++; g.miss += g.hint === 2 ? 1 : 0; const m = g.sol[g.ply];
  const q = m >> 7, n = X.NAME[g.p.bd[q] & 7]; if (g.hint < 2) { board.show([], [{ q }]); say({ h: 'Gợi ý', t: `Quân cần đi là ${n} đang được đánh dấu. Đi tới ô nào thì bạn thử tìm, hoặc bấm Gợi ý lần nữa để hiện mũi tên.` }); }
  else { board.show([{ m }]); say({ h: 'Gợi ý', t: `${X.vi(g.p, m)}: ${Coach.good(g.p, m, { deep: false }).slice(0, 2).join(', ') || 'nước mở đầu của đòn'}.` }); }
}
async function showSol() {
  const g = G; g.miss += 2; g.retry = null; g.busy = true; g.ply = 0; rewind(0); board.open(false); const tx = [];
  for (const m of g.sol) { say({ h: 'Lời giải', t: tx.concat(X.vi(g.p, m)).join(', ') + '.' }); tx.push(X.vi(g.p, m)); board.show([{ m, c: g.p.st === g.side ? 'ok' : 'bad' }]); await wait(900); if (!live(g) || g.ply) return; push(m); await wait(450); if (!live(g)) return; }
  g.busy = false; const again = () => { g.ply = 0; g.hint = 0; rewind(0); say({ h: puzAsk(g.P), t: 'Giờ tự đi lại một lần cho nhớ.' }); turn(g); };
  say({ h: 'Lời giải', t: tx.join(', ') + '.', btn: [['Tự đi lại', again, 1], ['Bỏ qua', () => next(g)]] });
}
function schedule(o, ok) { o.box = ok ? Math.min((o.box ?? 0) + 1, 6) : 0; o.due = Date.now() + [0, 1, 3, 7, 16, 35, 90][o.box] * DAY; }
function solved(g, txt) {
  const { id, P } = g.items[g.i], ok = !g.miss, het = !g.p.legal().length;
  if (!het && !P.err) txt += gain(P); chime('xong'); g.busy = false; g.retry = null; if (ok) g.clean++;
  if (P.err) { const e = S().err.find(x => x.id === P.err.id); if (e) { schedule(e, ok); e.t2 = Date.now(); if (e.box > 4) S().err = S().err.filter(x => x !== e); } }
  else { const o = S().puz[id] || (S().puz[id] = { ok: 0, miss: 0 }); o.ok++; if (!ok) { o.miss++; o.r = 1; } o.t = Date.now(); schedule(o, ok); if (o.box > 4) o.r = 0; }
  learned(); Store.save(); const end = g.i + 1 >= g.items.length;
  say({ c: 'best', h: ok ? 'Chính xác' : 'Được rồi', t: txt + (ok ? '' : ' Thế này sẽ quay lại trong mục Ôn tập.'), btn: [[end ? 'Xong bài' : 'Thế tiếp theo', () => next(g), 1]] });
}
function next(g) { if (g.i + 1 < g.items.length) return load(g, g.i + 1); finish(g, g.clean, g.items.length, `${g.clean} trên ${g.items.length} thế giải đúng ngay lần đầu.`, g.clean < g.items.length ? 'Các thế còn vướng đã được xếp vào mục Ôn tập.' : 'Không vấp thế nào.'); }
function finish(g, s, n, t, tip, more = []) {
  learned(); if (g.l) { const o = S().done[g.l.id]; if (!o || o.s <= s) S().done[g.l.id] = { s, n, t: Date.now() }; } S().cur = null; Store.save(); const nx = g.l && nextLesson(g.l.id);
  G.retry = null; board.open(false); say({ c: 'best', h: 'Xong bài', t, tip, btn: [...(nx ? [['Bài tiếp: ' + nx.t, () => start(nx), 1]] : []), ...more, ['Về trang chính', home]] }); bar([]);
}

// ---------- Khai cuộc ----------
function opening(l) {
  const o = D.OPN[l.ids[0]], g = { k: 'open', l, o, side: o.s, fen: X.START, sol: o.m.split(' ').map(X.fromUci), pass: 1, miss: 0, bad: 0, go: openGo }; enter(g);
  bar([['goi', 'Gợi ý', () => { if (g.retry) g.retry(); if (!board.lock) { g.bad++; board.show([{ m: g.sol[g.ms.length] }]); } }], ['lai', 'Làm lại', () => { rewind(0); openStep(); }]]); openStep(o.i);
}
async function openStep(intro) {
  const g = G; let i = g.ms.length; g.retry = null; head(g.o.t, g.pass === 1 ? 'Lượt 1: đi theo mũi tên' : 'Lượt 2: tự nhớ lại'); let may = null; board.open(false);
  if (i < g.sol.length && g.p.st !== g.side) { g.busy = true; await wait(i ? 600 : 300); if (!live(g)) return; may = { vi: X.vi(g.p, g.sol[i]), why: Coach.low(g.o.c[i] || '').replace(/\.$/, '') }; push(g.sol[i++]); g.busy = false; }
  if (i >= g.sol.length) return openEnd(may); const m = g.sol[i], c = g.o.c[i] || '';
  if (g.pass === 1) { say({ h: `Đi ${X.vi(g.p, m)}`, t: (intro ? intro + ' ' : '') + c, may }); board.show([{ m }]); } else say({ h: 'Nước tiếp theo là gì?', t: intro || (g.ok ? 'Đúng. ' + g.ok : ''), may });
  board.open(true); board.show(g.pass === 1 ? [{ m }] : []);
}
async function openGo(m) {
  const g = G, i = g.ms.length, exp = g.sol[i], before = g.ms.slice(); if (m === exp) { g.ok = g.o.c[i] || ''; g.bad = 0; push(m); chime('dung'); return openStep(); }
  if (g.pass === 1) { board.open(true); board.show([{ m: exp }]); chime('sai'); return note('Lượt này đi theo mũi tên đã nhé.'); }
  board.open(false); g.busy = true; push(m); g.miss++; g.bad++; say({ c: 'cho', h: 'Đang xem nước này' }); const j = await ask({ k: 'judge', fen: g.fen, ms: before, m, t: 500 }); if (!live(g)) return; g.busy = false;
  g.retry = () => { rewind(before.length); say({ h: 'Nhớ lại xem', t: g.o.c[i] || '' }); board.open(true); if (g.bad > 1) board.show([{ m: exp }]); g.retry = null; };
  chime('sai'); const okm = j.rv.g <= 2; if (!okm && j.rv.reply) board.show([{ m: j.rv.reply, c: 'bad' }]);
  say({ c: okm ? 'ok' : j.rv.c, h: okm ? 'Chơi được, nhưng bài này đi khác' : j.rv.title, t: j.rv.text, tip: okm ? 'Trong ván thật bạn cứ dùng. Giờ tập cho thuộc biến mẫu.' : j.rv.tip, btn: [['Thử lại', g.retry, 1]] });
}
function openEnd(may) {
  const g = G; if (g.pass === 1) { board.open(false); return say({ c: 'good', h: 'Xong lượt 1', t: 'Giờ tự đi lại từ đầu, không có mũi tên.', may, btn: [['Bắt đầu lượt 2', () => { g.pass = 2; g.ok = ''; rewind(0); openStep('Nhớ ý chính: ' + g.o.i); }, 1]] }); }
  const on = () => playGame({ ms: g.ms.slice(), lv: S().lv, side: g.side, t: 'Đánh tiếp từ khai cuộc' }); finish(g, Math.max(1, 5 - g.miss), 5, g.miss ? `Thuộc biến này sau ${g.miss} lần vấp.` : 'Thuộc cả biến, không vấp nước nào.', 'Khai cuộc chỉ nhớ lâu khi đem ra đánh thật.', [['Đánh tiếp với máy', on]]);
}

// ---------- Đấu với máy, cờ tàn ----------
const LEVEL = ['', 'Cún con', 'Em bé', 'Nhóc tì', 'Thiếu niên', 'Đeng Híu', 'Lão luyện', 'Tiên ông', 'Đắc đạo'];
function playGame(o) { // o: {lv, side, fen?, ms?, goal?, n?, l?, t?, i?}
  const g = { k: 'play', fen: X.START, ms: [], rv: {}, re: 0, ...o, go: playGo, busy: false }; enter(g);
  head(g.t || `Cấp ${g.lv}: ${LEVEL[g.lv]}`, sub(g)); S().cur = null; const f = { h: g.goal === 'draw' ? 'Giữ cho được hòa' : g.goal ? 'Thắng thế này' : `Bạn cầm ${BEN[g.side]}`, t: g.i || (g.goal ? '' : g.l ? g.l.t + '. Đi tự nhiên, mỗi nước mình sẽ nhận xét.' : 'Đi tự nhiên, mỗi nước mình sẽ nhận xét.') };
  bar([['goi', 'Gợi ý', playHint], ['lai', 'Đi lại', takeBack], ['thua', g.goal ? 'Làm lại' : 'Xin thua', () => g.over ? home() : g.goal ? playGame({ ...o, ms: [] }) : say({ h: 'Xin thua ván này?', btn: [['Xin thua', () => over(g, -1, 'Bạn xin thua.'), 1], ['Đánh tiếp', () => { say({ h: 'Đánh tiếp' }); if (g.p.st === g.side) board.open(true); }]] })]]);
  say(f); if (g.p.st === g.side) { board.open(true); warm(g); } else botGo(g, f);
}
const sub = g => g.goal === 'draw' ? `Giữ ${g.n} nước: còn ${Math.max(0, g.n - (g.ms.length >> 1))}` : `Nước ${(g.ms.length >> 1) + 1}, bạn cầm ${BEN[g.side]}`;
const warm = g => ask({ k: 'think', fen: g.fen, ms: g.ms, t: 350 });
function status(g) { // null hoặc [kết quả với người chơi, lý do]
  const p = g.p, me = p.st === g.side; if (!p.legal().length) return [me ? -1 : 1, p.check(p.st) ? (me ? 'Tướng bạn hết đường.' : 'Tướng máy hết đường.') : (me ? 'Bạn hết nước đi.' : 'Máy hết nước đi, tính là thua.')];
  const r = p.rep(2); if (r === 1) return [0, 'Lặp lại thế cờ ba lần.']; if (r) return [(r === 2) === me ? 1 : -1, 'Chiếu dai bị xử thua.'];
  let a = 0; for (const c of p.bd) if ((c & 7) > 3) a++; if (!a) return [0, 'Hai bên không còn quân tấn công.'];
  let q = 0; for (let i = p.n - 1; i >= 0 && !p.sC[i]; i--) q++; if (q >= 100) return [0, 'Năm mươi nước không ăn quân.'];
  if (g.goal === 'draw' && g.ms.length >= g.n * 2) return [0, `Giữ được ${g.n} nước.`]; return null;
}
// Nước do app chỉ (gợi ý, "Nên đi gì?"): nhớ theo đúng thế cờ, và khi người chơi đi theo thì không chấm lại bằng phép tính khác
const keyOf = ms => ms.join(',');
function trust(g, ms, r) { const p = Brain.pos(g.fen, ms); g.hi = { key: keyOf(ms), r, j: { best: r.best, r: r.best, rv: Coach.review(p, r.best.m, r.best, r.best, { ply: ms.length }) } }; }
async function playGo(m) {
  const g = G, before = g.ms.slice(); board.open(false); g.busy = true; push(m); head($('#ten').textContent, sub(g)); const e = status(g);
  if (!e) say({ c: 'cho', h: S().set.noi ? 'Đang xem nước của bạn' : 'Máy đang nghĩ' });
  const hi = g.hi && g.hi.key === keyOf(before) && g.hi.r.best.m === m ? g.hi.j : null;
  const j = hi || await ask({ k: 'judge', fen: g.fen, ms: before, m, t: g.goal ? 700 : 420 }); if (!live(g)) return; const v = j.rv, n = before.length;
  let stop = v.g >= 4; if (g.goal === 'win' && j.best.s > 350 && j.r.s < 130 && v.g > 0) { stop = true; if (v.g < 4) { v.c = 'mist'; v.title = 'Bỏ mất thế thắng'; v.best = v.best || { m: j.best.m, vi: X.vi(Brain.pos(g.fen, before), j.best.m), why: '' }; } }
  g.rv[n] = { g: v.g, c: v.c, h: v.title, t: v.text, tip: v.tip, k: v.kind || '', w: +v.win.toFixed(3), l: +v.loss.toFixed(3), b: v.best && v.best.m, bv: v.best && v.best.vi, bw: v.best && v.best.why };
  if (v.g >= 4 && v.best) remember(g, before, m, v);
  if (e) { g.busy = false; return over(g, e[0], e[1]); }
  if (S().set.noi || stop && S().set.dung) chime(stop || v.g > 2 ? 'sai' : 'dung');
  const o = { c: v.c, h: v.title, t: v.text, tip: v.tip, best: v.best && v.g > 2 ? v.best : null };
  if (stop && S().set.dung) {
    g.busy = false; if (v.reply) board.show([{ m: v.reply, c: 'bad' }]); g.retry = () => { g.re++; g.retry = null; rewind(n); delete g.rv[n]; say({ h: 'Đi lại', t: v.tip || 'Tìm nước khác.' }); board.open(true); };
    const see = () => { g.re++; g.retry = null; rewind(n); delete g.rv[n]; board.open(true); board.show([{ m: v.best.m }]); trust(g, before, { best: j.best }); say({ h: 'Nước nên đi', t: v.best.vi + (v.best.why ? ': ' + v.best.why : '') + '.' }); };
    return say({ c: v.c, h: v.title, t: v.text, tip: v.tip, btn: [['Đi lại', g.retry, 1], ['Nên đi gì?', see], ['Cứ đi tiếp', () => { g.retry = null; botGo(g, o); }]] });
  }
  botGo(g, S().set.noi ? o : null);
}
async function botGo(g, prev) {
  g.busy = true; board.open(false); board.show(); if (prev) say({ ...prev, extra: '<p class="nho">Máy đang nghĩ…</p>' }); const t0 = Date.now(); let book = [];
  if (g.fen === X.START && g.ms.length < 12) { const k = g.ms.map(X.uci).join(' '); book = [...new Set(D.BOOK.filter(b => b.startsWith(k) && b.length > k.length).map(b => b.slice(k ? k.length + 1 : 0).split(' ')[0]))]; }
  const r = await ask({ k: 'bot', fen: g.fen, ms: g.ms, lv: g.lv, book }); if (!live(g)) return; await wait(Math.max(0, 450 - (Date.now() - t0))); if (!live(g)) return;
  push(r.m); g.busy = false; head($('#ten').textContent, sub(g)); if (!g.goal || g.l) S().cur = { fen: g.fen, ms: g.ms, lv: g.lv, side: g.side, goal: g.goal, n: g.n, l: g.l, eid: g.eid, q: g.q, rv: g.rv, re: g.re, t: g.t, i: g.i }; Store.save();
  const e = status(g); if (e) return over(g, e[0], e[1]);
  const it = r.it, nh = S().set.nhac && it.threat.length, warn = g.p.check(g.side) ? 'Tướng bạn đang bị chiếu.' : nh ? 'Để ý: đang bị dọa ' + it.threat.map(x => x.n).join(' và ') + '.' : it.gift && S().set.noi && g.lv < 5 && !g.goal ? 'Máy vừa để hở một quân. Tìm xem.' : '';
  say({ ...(prev || { h: 'Tới lượt bạn' }), may: { vi: it.vi, why: it.why }, warn }); board.open(true); if (nh) board.show([], it.threat.map(x => ({ q: x.q }))); warm(g);
}
async function playHint() {
  const g = G; if (g.over) return; if (g.retry) g.retry(); if (board.lock) return; const ms = g.ms.slice();
  if (!g.hi || g.hi.key !== keyOf(ms) || !g.hi.r.h) { g.busy = true; board.open(false); say({ c: 'cho', h: 'Đang tìm nước hay' }); const r = await ask({ k: 'hint', fen: g.fen, ms, t: g.goal ? 1500 : 800, j: g.goal ? 800 : 450 }); g.busy = false; if (!live(g)) return; trust(g, ms, r); board.open(true); }
  const { r } = g.hi; board.show([{ m: r.best.m }]); say({ h: 'Gợi ý: ' + X.vi(g.p, r.best.m), t: r.h.b.replace(/^[^:]*(: )?/, '').replace(/^./, c => c.toUpperCase()) });
}
function takeBack() { const g = G; if (g.over) return; if (g.retry) return g.retry(); let n = g.ms.length; do n--; while (n >= 0 && (n + (g.fen.endsWith('b') ? 1 : 0) & 1) !== g.side); if (n < 0) return note('Chưa có nước nào để đi lại.'); g.re++; for (const k in g.rv) if (+k >= n) delete g.rv[k]; rewind(n); head($('#ten').textContent, sub(g)); say({ h: 'Đã lùi một nước' }); board.open(true); }
function remember(g, ms, m, v) {
  const p = Brain.pos(g.fen, ms), f = p.fen(), id = f + '|' + X.uci(v.best.m); let e = S().err.find(x => x.id === id);
  if (!e) S().err.unshift(e = { id, f, b: X.uci(v.best.m), n: 0 }); Object.assign(e, { p: X.uci(m), v: X.vi(p, m), x: v.text, k: v.kind || 'quiet', t: Date.now(), t2: Date.now(), box: 0, due: Date.now() }); e.n++; S().err = S().err.slice(0, 80); Store.save();
}
function over(g, r, why) {
  g.over = true; g.busy = false; g.retry = null; board.open(false); S().cur = null; learned(); const win = g.goal === 'draw' ? r >= 0 : r > 0; if (win) chime('xong'); else if (r < 0 || g.goal) chime('sai');
  if (g.goal) {
    const ok = g.goal === 'win' ? r > 0 : r >= 0, again = () => playGame({ goal: g.goal, n: g.n, fen: g.fen, lv: g.lv, side: g.side, l: g.l, eid: g.eid, q: g.q, t: g.t, i: g.i }); Store.save();
    if (!ok) return say({ c: 'blun', h: g.goal === 'win' ? (r ? 'Thua mất rồi' : 'Hòa, chưa thắng được') : 'Để thua mất', t: why, tip: g.i, btn: [['Đánh lại thế này', again, 1], ['Về trang chính', home]] });
    const q = g.q || []; if (q.length) return say({ c: 'best', h: g.goal === 'win' ? 'Thắng rồi' : 'Giữ được hòa', t: why, btn: [['Thế tiếp theo', () => endgame(g.l, q), 1]] });
    return g.l ? finish(g, 1, 1, why + ` Xong cả bài sau ${g.ms.length + 1 >> 1} nước ở thế cuối.`, g.i) : say({ c: 'best', h: 'Đạt', t: why, btn: [['Về trang chính', home, 1]] });
  }
  const v = Object.values(g.rv), game = { t: Date.now(), lv: g.lv, side: g.side, fen: g.fen, ms: g.ms.map(X.uci).join(' '), res: r, re: g.re, rv: g.rv }; if (g.ms.length > 7) S().games.unshift(game); S().games = S().games.slice(0, 20);
  if (g.l) { const o = S().done[g.l.id]; if (g.ms.length > 15 || r > 0) S().done[g.l.id] = { s: Math.max(o ? o.s : 0, r > 0 ? 2 : 1), n: 2, t: Date.now() }; } Store.save();
  const n = f => v.filter(f).length, nx = g.l && S().done[g.l.id] && nextLesson(g.l.id), up = r > 0 && g.lv < 8 && g.re < 3;
  const k = {}; v.forEach(x => { if (x.k && x.g > 2) k[x.k] = (k[x.k] || 0) + 1; }); const top = Object.keys(k).sort((a, b) => k[b] - k[a])[0];
  say({ c: r > 0 ? 'best' : r ? 'mist' : 'ok', h: r > 0 ? 'Bạn thắng' : r ? 'Bạn thua' : 'Hòa', t: why, tip: (top ? `Lỗi hay gặp nhất ván này: ${KIND[top][0].toLowerCase()}. ${KIND[top][1]}` : '') + (up ? ` Thắng gọn rồi, thử máy cấp ${g.lv + 1}.` : ''),
    extra: `<div class="dem"><div><b>${n(x => x.g < 3)}</b>nước ổn</div><div><b>${n(x => x.g === 3)}</b>chưa chính xác</div><div><b>${n(x => x.g > 3)}</b>sai lầm</div></div>`,
    btn: [['Xem lại ván', () => replay(game), 1], ...(nx ? [['Bài tiếp: ' + nx.t, () => start(nx)]] : []), [up ? `Đấu cấp ${g.lv + 1}` : 'Ván mới', () => { S().lv = up ? g.lv + 1 : g.lv; playGame({ lv: S().lv, side: g.side }); }]] }); bar([]);
}
function endgame(l, q) { const id = q[0], e = D.END[id]; playGame({ goal: e.g, n: e.n, fen: e.f, lv: 7, side: e.s, l, eid: id, q: q.slice(1), t: e.t, i: e.i }); }

// ---------- Xem lại ván ----------
const KIND = { hang: ['Để quân bị ăn', 'Trước khi đặt quân, xem ô đó ai ngắm, ai giữ.', 'h1'], mate: ['Hở Tướng', 'Trước mỗi nước, tìm xem đối phương chiếu được ở đâu.', 'a3'], missmate: ['Bỏ lỡ nước hết cờ', 'Tướng đối phương hở thì xét nước chiếu trước.', 'a3'], tactic: ['Không thấy đòn của đối phương', 'Tính nước chiếu, ăn, dọa của họ trước.', 'h5'], misscap: ['Bỏ lỡ quân ăn được', 'Mỗi nước, liếc các quân không ai giữ.', 'h1'], slow: ['Ra quân chậm', 'Đưa hai Xe ra trước nước thứ 8.', 'k-o307'], king: ['Tướng rời chỗ sớm', 'Khai cuộc để Tướng yên.', 'k-o306'], pass: ['Quên đỡ đòn', 'Sau nước của đối phương, tìm xem họ vừa dọa gì.', 'h4'], quiet: ['Nhường thế chủ động', 'Chưa có đòn thì cải thiện quân đứng dở nhất.', 'h3'] };
function replay(o) {
  const all = o.ms.split(' ').map(X.fromUci), g = { k: 'rev', fen: o.fen, all, ms: [], side: o.side, rv: o.rv, o, go() {} }; enter(g); head('Xem lại ván', `Máy cấp ${o.lv}, ${o.res > 0 ? 'thắng' : o.res ? 'thua' : 'hòa'}`);
  const es = Object.keys(o.rv).map(Number).filter(i => o.rv[i].g > 2).sort((a, b) => a - b); g.to = n => { n = Math.max(0, Math.min(all.length, n)); const one = n === g.ms.length + 1; if (one) push(all[n - 1]); else { g.ms = all.slice(0, n); rewind(n); } show(); };
  const show = () => {
    const n = g.ms.length, v = o.rv[n - 1], nx = es.find(i => i + 1 > n);
    bar([['dau', 'Đầu ván', n && (() => g.to(0))], ['lui', 'Lùi', n && (() => g.to(n - 1))], ['ke', 'Tới', n < all.length && (() => g.to(n + 1))], ['cuoi', 'Lỗi kế', nx !== undefined && (() => g.to(nx + 1))], ['lai', 'Đánh lại', v && v.b && v.g > 1 && (() => playGame({ fen: o.fen, ms: all.slice(0, n - 1), lv: o.lv, side: o.side, t: 'Đánh lại từ chỗ sai' }))]]);
    const x = chart(g, es); if (v) { say({ c: v.c, h: v.h, t: v.t, tip: v.g > 2 ? v.tip : '', best: v.g > 2 && v.b ? { vi: v.bv, why: v.bw } : null, top: x }); if (v.g > 2 && v.b) { rewind(n - 1); g.ms = all.slice(0, n); board.show([{ m: all[n - 1], c: 'bad' }, { m: v.b }]); board.last = 0; board.draw(); g.p = Brain.pos(g.fen, g.ms); } }
    else say({ h: n ? (n > all.length - 1 ? 'Hết ván' : 'Máy đi ' + X.vi(Brain.pos(g.fen, g.ms.slice(0, -1)), all[n - 1])) : 'Thế ban đầu', t: n ? '' : es.length ? `Có ${es.length} chỗ đáng xem lại. Bấm Lỗi kế để xem từng chỗ. Đường biểu đồ cao là bạn đang hơn.` : 'Ván này không có lỗi nào đáng kể.', top: x });
  };
  show();
}
function chart(g, es) { // khả năng thắng của người chơi theo từng nước
  const L = g.all.length || 1, w = 400, h = 84, x = i => 4 + (w - 8) * i / L, y = v => 6 + (h - 12) * (1 - v), pts = [[0, .5], ...Object.keys(g.rv).map(Number).sort((a, b) => a - b).map(i => [i + 1, g.rv[i].w])], d = pts.map((p, i) => (i ? 'L' : 'M') + x(p[0]).toFixed(1) + ' ' + y(p[1]).toFixed(1)).join('');
  return `<svg class="do" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="Khả năng thắng của bạn theo từng nước"><rect width="${w}" height="${h}" fill="#f9e4c6"/><path d="${d}L${x(pts[pts.length - 1][0])} ${h}L4 ${h}Z" fill="#24705f" opacity=".22"/><path d="M0 ${h / 2}H${w}" stroke="#b99a6c" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/><path d="${d}" fill="none" stroke="#24705f" stroke-width="2.5" vector-effect="non-scaling-stroke"/>${es.map(i => `<path d="M${x(i + 1)} ${y(g.rv[i].w)}h.01" stroke="#b93230" stroke-width="9" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`).join('')}<path d="M${x(g.ms.length)} 0V${h}" stroke="#03405c" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
}
$('#thay').addEventListener('click', e => { const c = e.target.closest('.do'); if (c && G.to) { const [x, , w] = cham(c, e); G.to(Math.round(x / w * G.all.length)); } });

// ---------- Lộ trình ----------
const LES = D.STAGE.flatMap((s, i) => s.l.map(l => ({ ...l, st: i }))), les = id => LES.find(l => l.id === id);
const nextLesson = id => { const i = LES.findIndex(l => l.id === id); return LES.slice(i + 1).find(l => !S().done[l.id]) || LES.find(l => !S().done[l.id] && l.id !== id); };
const now = () => LES.find(l => !S().done[l.id]) || LES[LES.length - 1];
function start(l) {
  if (l.k === 'puz') puzzles({ t: l.t, l, items: l.ids.map(id => ({ id, P: D.PUZ[id] })), quiet: l.id[0] === 'l' || l.id[0] === 'a' });
  else if (l.k === 'open') opening(l); else if (l.k === 'end') endgame(l, l.ids); else playGame({ lv: l.lv, side: l.id === 'i8' ? 1 : 0, l });
}
const what = l => l.k === 'puz' ? `${l.ids.length} thế cờ` : l.k === 'open' ? 'Khai cuộc, đi hai lượt' : l.k === 'end' ? `${l.ids.length} thế, đánh tới cùng với máy` : `Đấu máy cấp ${l.lv}`;
const SIGN = 'KPRCpNBAcrk';
function preview(l) { const p = l.k === 'puz' ? D.PUZ[l.ids[0]].f : l.k === 'end' ? D.END[l.ids[0]].f : X.START, q = new X.Pos(p); if (l.k === 'open') D.OPN[l.ids[0]].m.split(' ').slice(0, 9).forEach(m => q.make(X.fromUci(m))); return [q, l.k === 'end' ? D.END[l.ids[0]].s : l.k === 'open' ? D.OPN[l.ids[0]].s : l.k === 'puz' && p.endsWith('b') ? 1 : 0]; }
function mini(host, p, flip) { const b = new Board(host, { mini: true }); b.flip = !!flip; b.set(p); }
// Trượt trang tới vị trí y rồi dừng khớp; chạm hoặc lăn chuột là nhường ngay cho người dùng.
let trId = 0;
function truot(y) {
  const m = $('#may'), a = m.scrollTop, b = Math.min(y, m.scrollHeight - m.clientHeight); cancelAnimationFrame(trId); if (still.matches) { m.scrollTop = b; return; }
  const T = 560; let t0 = 0; const f = t => { t0 = t0 || t; const k = Math.min(1, (t - t0) / T), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2; m.scrollTop = a + (b - a) * e; if (k < 1) trId = requestAnimationFrame(f); }; trId = requestAnimationFrame(f);
}
for (const e of ['touchstart', 'wheel', 'hashchange']) addEventListener(e, () => cancelAnimationFrame(trId), { passive: true });
function pageHoc() {
  const l = now(), st = D.STAGE[l.st], c = S().cur, n = LES.filter(x => S().done[x.id]).length;
  $('#hoc').innerHTML = `<div class="tiep"><button class="xem" aria-label="Vào bài ${esc(l.t)}"></button><div><h2>${esc(l.t)}</h2><p>${esc(st.d)} ${esc(what(l))}.</p><div class="dong"><button class="chinh" id="vao">${chu(n ? 'Luyện tiếp' : 'Bắt đầu luyện')}</button><button class="phu" id="chon">${chu('Chọn bài')} ${IC.xuong}</button>${c ? '<button class="phu" id="dang">' + chu('Đánh nốt ván dở') + '</button>' : ''}</div></div></div>
  <div class="ds"><div class="ds-dau"><h2 id="ds-ten" tabindex="-1">Chọn bài</h2><button class="tron nhac"></button><button class="tron" id="ve-dau" aria-label="Về đầu trang">${IC.len}</button></div><div class="lo">${D.STAGE.map((s, i) => { const ls = LES.filter(x => x.st === i), d = ls.filter(x => S().done[x.id]).length; return `<details class="chang${d === ls.length ? ' xong' : ''}"${i === l.st ? ' open' : ''}><summary>${disc(SIGN[i], !d && i !== l.st)}<div><h3>${esc(s.t)}</h3><p class="nho">${esc(s.d)}</p></div><b>${d === ls.length ? 'Xong' : d + '/' + ls.length}</b></summary><ul>${ls.map(x => `<li><button class="bai${S().done[x.id] ? ' x' : ''}${x.id === l.id ? ' moi' : ''}" data-l="${x.id}"><span><b>${esc(x.t)}</b><small>${esc(what(x))}${x.k === 'puz' && S().done[x.id] ? `, đúng ngay ${S().done[x.id].s}` : ''}</small></span><i>${IC.v}</i></button></li>`).join('')}</ul></details>`; }).join('')}</div></div>`;
  const [p, f] = preview(l); mini($('#hoc .xem'), p, f); $('#hoc .xem').onclick = $('#vao').onclick = () => start(l); if (c) $('#dang').onclick = () => playGame({ ...c });
  $('#hoc').onclick = e => { const b = e.target.closest('[data-l]'); if (b) start(les(b.dataset.l)); };
  $('#chon').onclick = () => { const m = $('#may'), d = $('.ds'); let y = 0; for (let e = d; e && e !== m; e = e.offsetParent) y += e.offsetTop; truot(y); $('#ds-ten').focus({ preventScroll: true }); }; $('#ve-dau').onclick = () => truot(0); veNhac();
}
function pageDau() {
  const s = S(); $('#dau').innerHTML = `${s.cur ? '<div class="muc"><h2>Ván đang dở</h2><button class="chinh" id="dau-tiep">' + chu('Đánh tiếp') + '</button></div>' : ''}
  <div class="muc"><h2>Chọn sức máy</h2><fieldset class="cap suc">${LEVEL.slice(1).map((t, i) => `<label><input type="radio" name="lv" id="lv${i + 1}" value="${i + 1}"${s.lv === i + 1 ? ' checked' : ''}>${mat(i + 1)}<i>${i + 1}</i>${esc(t)}</label>`).join('')}</fieldset></div>
  <div class="muc"><h2>Cầm quân</h2><fieldset class="cap hai">${[['0', 'Đỏ, đi trước', 'K'], ['1', 'Đen, đi sau', 'k'], ['2', 'Bốc thăm', '']].map(a => `<label><input type="radio" name="ben" id="ben${a[0]}" value="${a[0]}"${String(s.side) === a[0] ? ' checked' : ''}>${disc(a[2])}${a[1]}</label>`).join('')}</fieldset><div class="dong"><button class="chinh" id="dau-moi">${chu('Bắt đầu ván mới')}</button></div></div>
  ${s.games.length ? `<div class="muc"><h2>Ván đã đánh</h2><ul class="van">${s.games.map((g, i) => { const e = Object.values(g.rv).filter(v => v.g > 3).length, d = new Date(g.t); return `<li><button data-g="${i}"><b class="${g.res > 0 ? 't' : g.res ? 'b' : ''}">${g.res > 0 ? 'Thắng' : g.res ? 'Thua' : 'Hòa'}</b>${mat(g.lv)}<span>Cấp ${+g.lv}: ${LEVEL[g.lv]}<br><small class="nho">${e ? e + ' sai lầm' : 'không sai lầm'}</small></span><small class="nho">${d.getDate()}/${d.getMonth() + 1}</small></button></li>`; }).join('')}</ul></div>` : ''}`;
  const get = n => +$(`#dau [name=${n}]:checked`).value; $('#dau').onchange = () => { s.lv = get('lv'); s.side = get('ben'); s.set.t = Date.now(); Store.save(); };
  $('#dau-moi').onclick = () => { const b = get('ben'); playGame({ lv: get('lv'), side: b === 2 ? Math.random() * 2 | 0 : b }); }; if (s.cur) $('#dau-tiep').onclick = () => playGame({ ...s.cur });
  $('#dau').onclick = e => { const b = e.target.closest('[data-g]'); if (b) replay(s.games[+b.dataset.g]); };
}
function due() { const t = Date.now(), s = S(); return [...s.err.filter(e => e.due <= t).map(e => ({ id: e.id, P: { f: e.f, m: e.b, err: e } })), ...Object.keys(s.puz).filter(i => s.puz[i].r && s.puz[i].due <= t && D.PUZ[i]).map(id => ({ id, P: D.PUZ[id] }))].slice(0, 12); }
function pageOn() {
  const s = S(), q = due(), k = {}; s.err.forEach(e => k[e.k] = (k[e.k] || 0) + (e.n || 1)); const ks = Object.keys(k).filter(x => KIND[x]).sort((a, b) => k[b] - k[a]).slice(0, 4), mx = k[ks[0]] || 1, cats = Object.keys(D.CAT), by = c => Object.keys(D.PUZ).filter(i => D.PUZ[i].c === c);
  const later = s.err.length + Object.values(s.puz).filter(x => x.r).length;
  $('#on').innerHTML = `<div class="muc"><h2>${q.length ? `Có ${q.length} thế cần ôn` : 'Chưa có thế nào tới hạn ôn'}</h2><p>${q.length ? 'Gồm chỗ bạn đi sai khi đấu với máy và các thế từng giải vướng.' : later ? `${later} thế đang chờ tới ngày ôn lại.` : 'Khi bạn đi sai trong ván đấu hoặc giải vướng một thế, nó sẽ tự vào đây.'}</p>${q.length ? '<div class="dong"><button class="chinh" id="on-di">' + chu('Ôn ngay') + '</button></div>' : ''}</div>
  ${ks.length ? `<div class="muc"><h2>Bạn hay mắc</h2><ul class="loi">${ks.map(x => `<li><b>${KIND[x][0]}, ${k[x]} lần</b><div class="v"><i style="width:${Math.round(100 * k[x] / mx)}%"></i></div><p class="nho">${KIND[x][1]}</p><button class="phu" data-l="${KIND[x][2]}">${nhan('Luyện: ' + les(KIND[x][2]).t)}</button></li>`).join('')}</ul></div>` : ''}
  <div class="muc"><h2>Luyện theo thế</h2><div class="kho">${cats.map(c => { const a = by(c); return a.length ? `<button data-c="${c}">${esc(D.CAT[c].t)}<small>${a.filter(i => s.puz[i]).length}/${a.length} thế</small></button>` : ''; }).join('')}</div></div>`;
  if (q.length) $('#on-di').onclick = () => puzzles({ t: 'Ôn tập', items: q, quiet: true });
  $('#on').onclick = e => { const b = e.target.closest('[data-c],[data-l]'); if (!b) return; if (b.dataset.l) return start(les(b.dataset.l)); const c = b.dataset.c, a = by(c), un = a.filter(i => !s.puz[i]); puzzles({ t: D.CAT[c].t, items: (un.length ? un : a).slice(0, 12).map(id => ({ id, P: D.PUZ[id] })) }); };
}
const PAGE = { hoc: pageHoc, dau: pageDau, on: pageOn };
function home() { location.hash = 'm-' + tab; }
let tab = 'hoc';
function route() {
  const h = location.hash.slice(3); if (h === 'choi') { if (G) return; location.replace('#m-hoc'); return; }
  G = null; $('#choi').hidden = true; const bia = !PAGE[h]; $('#bia').hidden = !bia; $('#nha').hidden = bia; if (bia) { $('#may').scrollTop = 0; return; } tab = h; for (const k in PAGE) { $('#' + k).hidden = k !== tab; const a = $(`.the [href="#m-${k}"]`); a.classList.toggle('o', k === tab); k === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); } PAGE[tab](); $('#may').scrollTop = 0;
}
function boot(hot) {
  $('#chung').innerHTML = PIECE_DEFS; board.svg.querySelector('defs').remove(); Store.load(hot && hot.S); Store.on = () => { if (!G) PAGE[tab](); };
  $('#lui').innerHTML = IC.lui; $('#lat').innerHTML = IC.lat; $('#mo-cai').innerHTML = $('#mo-cai2').innerHTML = IC.cai; $('#ve-bia').innerHTML = IC.lui; veNhac(); if (S().set.nen) setTimeout(taiNhac, 1200); $('#cai .chinh').innerHTML = chu('Xong'); document.querySelectorAll('.the a').forEach(a => { a.innerHTML = `<span>${IC[a.dataset.i]}${chu(a.textContent)}</span>`; }); $('#lui').onclick = home; $('#lat').onclick = () => { board.flip = !board.flip; sync(); };
  const f = ['noi', 'dung', 'nhac', 'so', 'tieng']; $('#mo-cai').onclick = $('#mo-cai2').onclick = () => { f.forEach(k => $('#s-' + k).checked = S().set[k]); $('#cai').showModal(); }; f.forEach(k => $('#s-' + k).onchange = e => { S().set[k] = e.target.checked; S().set.t = Date.now(); Store.save(); });
  addEventListener('hashchange', route); route();
}
try { window.claude?.hot?.snapshot?.(() => ({ S: S() })); } catch (_) {}
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data);
