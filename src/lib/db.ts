/** Small key-value layer over IndexedDB with a localStorage fallback. */
const NAME = 'climbinghub', STORE = 'kv';
let dbp: Promise<IDBDatabase | null> | null = null;
export let usingFallback = false;
function open(): Promise<IDBDatabase | null> {
  return (dbp ??= new Promise(res => {
    try {
      const r = indexedDB.open(NAME, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => { r.result.onclose = () => { dbp = null; }; res(r.result); };
      r.onerror = () => { usingFallback = true; res(null); };
    } catch { usingFallback = true; res(null); }
  }));
}
export async function getAll(): Promise<Record<string, unknown>> {
  const db = await open();
  if (!db) { const o: Record<string, unknown> = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.startsWith('kv:')) o[k.slice(3)] = JSON.parse(localStorage.getItem(k)!); } return o; }
  return new Promise((res, rej) => {
    const o: Record<string, unknown> = {}, c = db.transaction(STORE).objectStore(STORE).openCursor();
    c.onsuccess = () => { const cur = c.result; if (cur) { o[String(cur.key)] = cur.value; cur.continue(); } else res(o); };
    c.onerror = () => rej(c.error);
  });
}
export async function putMany(vals: Record<string, unknown>, retry = true): Promise<void> {
  const db = await open();
  if (!db) { for (const k in vals) localStorage.setItem('kv:' + k, JSON.stringify(vals[k])); return; }
  try {
    await new Promise<void>((res, rej) => {
      const tx = db.transaction(STORE, 'readwrite'), s = tx.objectStore(STORE);
      for (const k in vals) s.put(vals[k], k);
      tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
    });
  } catch (e) {
    // iOS can drop the connection after a long time in the background. Reopen once.
    if (!retry) throw e;
    dbp = null; await putMany(vals, false);
  }
}
