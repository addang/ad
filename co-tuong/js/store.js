// Tiến độ học: lưu trong máy; nếu trang chạy trên claude.ai thì đồng bộ thêm vào kho riêng của người xem.
const KEY = 'co-tuong-v1';
const blank = () => ({ done: {}, puz: {}, err: [], games: [], days: [], set: { nhac: true, dung: true, noi: true, so: true, tieng: true, nen: true, t: 0 }, cur: null, lv: 2, side: 0 });
const Store = {
  S: blank(), on: null, doc: null, ready: false, busy: false, again: false,
  load(hot) { try { const s = hot || JSON.parse(localStorage.getItem(KEY)); if (s && s.done) this.S = Object.assign(blank(), s, { set: Object.assign(blank().set, s.set) }); } catch (_) {} this.cloud(); },
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.S)); } catch (_) {} clearTimeout(this.tm); this.tm = setTimeout(() => this.push(), 1500); },
  merge(o) { // gộp, không bao giờ làm mất phần đã học
    const S = this.S; if (!o) return;
    for (const k in o.done || {}) if (!S.done[k] || o.done[k].s > S.done[k].s) S.done[k] = { ...o.done[k] };
    for (const k in o.puz || {}) if (!S.puz[k] || o.puz[k].t > S.puz[k].t) S.puz[k] = { ...o.puz[k] };
    const uni = (a, b, id) => { const m = new Map(a.map(x => [x[id], x])); for (const x of b || []) if (!m.has(x[id]) || (x.t2 || 0) > (m.get(x[id]).t2 || 0)) m.set(x[id], { ...x }); return [...m.values()]; };
    S.err = uni(S.err, o.err, 'id').sort((a, b) => b.t - a.t).slice(0, 80); S.games = uni(S.games, o.games, 't').sort((a, b) => b.t - a.t).slice(0, 20);
    S.days = [...new Set([...S.days, ...(o.days || [])])].sort().slice(-60); if (o.set && (o.set.t || 0) > (S.set.t || 0)) { S.set = { ...S.set, ...o.set }; S.lv = o.lv || S.lv; }
  },
  async cloud() {
    try {
      if (!window.claude || !window.claude.use) return; const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !user) return;
      const id = await user.id(); if (!id) return; this.doc = db.doc('data/users/' + id + '/progress'); await this.pull();
    } catch (_) {}
  },
  async pull() { const s = await this.doc.get(); if (s.metadata && s.metadata.fromCache && !s.exists) return; if (s.exists) this.merge(JSON.parse(JSON.stringify(s.data()))); this.ready = true; try { localStorage.setItem(KEY, JSON.stringify(this.S)); } catch (_) {} this.on && this.on(); if (Object.keys(this.S.done).length || Object.keys(this.S.puz).length || this.S.games.length) this.push(); },
  async push() {
    if (!this.doc) return; if (this.busy) { this.again = true; return; } this.busy = true;
    try { if (!this.ready) await this.pull(); else { const { cur, ...o } = this.S; const d = JSON.stringify(o); if (d !== this.sent) { await this.doc.set(JSON.parse(d)); this.sent = d; } } } catch (_) {}
    this.busy = false; if (this.again) { this.again = false; this.push(); }
  }
};
