/* The browser's own storage (IndexedDB) as a small disk: Disk.get(path) -> {type, body, at}. Used by the page and by sw.js. */
(function (root) {
  "use strict";
  let db; const open = () => (db = db || new Promise((ok, no) => { const r = indexedDB.open("reel-studio", 1); r.onupgradeneeded = () => r.result.createObjectStore("files"); r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; no(new Error("ব্রাউজারের স্টোরেজ খোলা গেল না। Private/Incognito উইন্ডো হলে সাধারণ উইন্ডোতে খোলো।")); }; }));
  const run = async (mode, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction("files", mode), q = f(t.objectStore("files")); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(/quota/i.test(String(t.error)) ? new Error("ব্রাউজারের জায়গা শেষ। পুরোনো কিছু কাজ মুছে দাও।") : t.error || new Error("storage")); }); };
  const under = (p) => IDBKeyRange.bound(p, p + "\uffff");
  root.Disk = {
    get: (p) => run("readonly", (s) => s.get(p)), put: (p, body, type = "") => run("readwrite", (s) => s.put({ type, body, at: Date.now() }, p)), del: (p) => run("readwrite", (s) => s.delete(p)),
    keys: (p) => run("readonly", (s) => s.getAllKeys(under(p))), all: (p) => run("readonly", (s) => s.getAll(under(p))),
  };
})(self);
