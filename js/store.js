// Kho ảnh trong máy (IndexedDB). "meta" chứa thông tin và ảnh nhỏ, "src" chứa ảnh gốc chưa filter,
// tách riêng để mở thư viện không phải đọc hết ảnh lớn.
let db = null;
export const photos = []; // cũ trước, mới sau

const wait = r => new Promise((ok, fail) => { r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); });
function write(run) {
  return new Promise((ok, fail) => {
    if (!db) { fail(new Error('nodb')); return; }
    const t = db.transaction(['meta', 'src'], 'readwrite');
    t.oncomplete = () => ok();
    t.onerror = t.onabort = () => fail(t.error || new Error('abort'));
    run(t.objectStore('meta'), t.objectStore('src'));
  });
}

// Bỏ các trường chỉ dùng lúc đang chạy.
const toMeta = ({ canvas, blob, url, stored, gone, tried, ...meta }) => meta;

export function setThumb(p, buffer) {
  if (p.url) URL.revokeObjectURL(p.url);
  p.thumb = buffer;
  p.url = URL.createObjectURL(new Blob([buffer], { type: 'image/jpeg' }));
}

export async function openStore() {
  const req = indexedDB.open('may-film', 1);
  req.onupgradeneeded = () => {
    req.result.createObjectStore('meta', { keyPath: 'id' });
    req.result.createObjectStore('src');
  };
  db = await wait(req);
  db.onversionchange = () => { db.close(); db = null; };
  const saved = await wait(db.transaction('meta').objectStore('meta').getAll());
  for (const p of saved) { p.stored = true; if (p.thumb) setThumb(p, p.thumb); }
  photos.unshift(...saved);
}

// Trả về false nếu máy không cho ghi; khi đó ảnh chỉ còn trong bộ nhớ tạm.
export async function savePhoto(p, blob) {
  try {
    const buffer = await blob.arrayBuffer();
    await write((meta, src) => { src.put(buffer, p.id); meta.put(toMeta(p)); });
    p.stored = true;
    // Người dùng đã xóa tấm này trong lúc đang ghi.
    if (p.gone) await erasePhotos([p]);
    return true;
  } catch (e) {
    console.error(e);
    p.blob = blob;
    return false;
  }
}

export const updatePhoto = p => (!p.stored || p.gone ? Promise.resolve()
  : write(meta => meta.put(toMeta(p))).catch(console.error));

export async function sourceOf(p) {
  if (p.blob) return p.blob;
  const buffer = await wait(db.transaction('src').objectStore('src').get(p.id));
  if (!buffer) throw new Error('missing');
  return new Blob([buffer], { type: 'image/jpeg' });
}

export function hidePhotos(list) {
  for (const p of list) { const i = photos.indexOf(p); if (i >= 0) photos.splice(i, 1); }
}
export function restorePhotos(list) {
  photos.push(...list);
  photos.sort((a, b) => a.id - b.id);
}
export function erasePhotos(list) {
  for (const p of list) { p.gone = true; if (p.url) URL.revokeObjectURL(p.url); }
  return write((meta, src) => { for (const p of list) { meta.delete(p.id); src.delete(p.id); } }).catch(() => {});
}
