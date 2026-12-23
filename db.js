// Хранилище «ключ — значение» в IndexedDB этого устройства.
let p;
const open = () => p ||= new Promise((ok, no) => { const r = indexedDB.open('mi-serialy', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (mode, f) => { const db = await open(); return new Promise((ok, no) => { const t = db.transaction('kv', mode), r = f(t.objectStore('kv')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); };
export const get = k => run('readonly', s => s.get(k));
export const set = (k, v) => run('readwrite', s => s.put(v, k));
