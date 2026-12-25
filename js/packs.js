// Bộ filter do người dùng nạp từ một file gói (xem tools/pack.py). Chỉ nằm trong máy, không có trên trang web.
// Dùng kho riêng, tách khỏi kho ảnh, để nạp hỏng cũng không ảnh hưởng tới ảnh.
import { FILTERS } from './filters.js';
import { LUT_SIZE } from './lut.js';

const MAGIC = 'LDCLUT01', BYTES = LUT_SIZE ** 3 * 3;
export const groups = []; // [{ id, name, filters: [{ id, name, lut }] }]
let db = null;

const wait = r => new Promise((ok, fail) => { r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); });
const idOf = (group, name) => `${group}/${name}`;
const loading = new Map();

function setGroups(list) {
  for (const g of groups) for (const f of g.filters) FILTERS.delete(f.id);
  loading.clear();
  groups.splice(0, groups.length, ...list.map(g => ({ id: g.name, name: g.name, filters: g.filters.map(name => ({ id: idOf(g.name, name), name, group: g.name, lut: null })) })));
  for (const g of groups) for (const f of g.filters) FILTERS.set(f.id, f);
}

function attach(group, buffer) {
  group.filters.forEach((f, i) => { f.lut = new Uint8Array(buffer, i * BYTES, BYTES); });
}

export async function openPacks() {
  const req = indexedDB.open('may-film-luts', 1);
  req.onupgradeneeded = () => req.result.createObjectStore('luts');
  db = await wait(req);
  db.onversionchange = () => { db.close(); db = null; };
  const index = await wait(db.transaction('luts').objectStore('luts').get('index'));
  if (index) setGroups(index);
}

// Đọc bảng màu của một nhóm vào bộ nhớ.
export function loadGroup(id) {
  const group = groups.find(g => g.id === id);
  if (!group || !group.filters.length || group.filters[0].lut) return Promise.resolve();
  if (!loading.has(id)) {
    const job = wait(db.transaction('luts').objectStore('luts').get(`g:${id}`)).then(buffer => {
      if (!buffer) throw new Error('missing');
      if (groups.includes(group)) attach(group, buffer);
    });
    loading.set(id, job);
    job.catch(() => loading.delete(id));
  }
  return loading.get(id);
}

// Chờ tới khi filter này dùng được. Lỗi đọc thì bỏ qua, ảnh sẽ ra màu gốc.
export async function need(filterId) {
  const f = FILTERS.get(filterId);
  if (f?.group && !f.lut) await loadGroup(f.group).catch(console.error);
}

const problem = message => Object.assign(new Error(message), { friendly: true });

export async function importPack(file, progress) {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (head.length < 12 || String.fromCharCode(...head.subarray(0, 8)) !== MAGIC) throw problem('File này không phải bộ filter. Hãy chọn file LinhDiCafe-filter.bin.');
  const length = new DataView(head.buffer).getUint32(8, true), start = 12 + length;
  let index;
  try { index = JSON.parse(await file.slice(12, start).text()); } catch { throw problem('File bộ filter bị hỏng. Hãy tải lại file.'); }
  const count = index.groups.reduce((n, g) => n + g.filters.length, 0);
  if (index.size !== LUT_SIZE || file.size !== start + count * BYTES) throw problem('File chưa tải xong hoặc bị hỏng. Hãy tải lại file.');

  const buffers = [];
  let at = start;
  for (const g of index.groups) {
    const end = at + g.filters.length * BYTES;
    buffers.push(await file.slice(at, end).arrayBuffer());
    at = end;
    progress((at - start) / (file.size - start));
  }
  // Ghi tất cả trong một lần: hỏng giữa chừng thì bộ cũ vẫn còn nguyên.
  let kept = true;
  try {
    await new Promise((ok, fail) => {
      const t = db.transaction('luts', 'readwrite'), s = t.objectStore('luts');
      t.oncomplete = ok;
      t.onerror = t.onabort = () => fail(t.error || new Error('abort'));
      s.clear();
      index.groups.forEach((g, i) => s.put(buffers[i], `g:${g.name}`));
      s.put(index.groups, 'index');
    });
  } catch (e) {
    console.error(e);
    kept = false;
  }
  setGroups(index.groups);
  groups.forEach((g, i) => attach(g, buffers[i]));
  return { count, kept };
}
