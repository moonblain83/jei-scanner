// jei-mote — IndexedDB 저장소

const DB_NAME = 'jei-mote-db';
const DB_VERSION = 1;
const STORE = 'entries';

let dbPromise = null;

function openDB() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) {
        reject(new Error('이 브라우저는 IndexedDB를 지원하지 않아요'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          const os = db.createObjectStore(STORE, { keyPath: 'id' });
          os.createIndex('date', 'date', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function reqToPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function store(mode) {
  const db = await openDB();
  return db.transaction(STORE, mode).objectStore(STORE);
}

export async function getAllEntries() {
  const os = await store('readonly');
  const list = await reqToPromise(os.getAll());
  return list || [];
}

export async function putEntry(entry) {
  const os = await store('readwrite');
  await reqToPromise(os.put(entry));
  return entry;
}

export async function deleteEntry(id) {
  const os = await store('readwrite');
  await reqToPromise(os.delete(id));
}

export async function clearAllEntries() {
  const os = await store('readwrite');
  await reqToPromise(os.clear());
}

export async function bulkPutEntries(entries) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const os = tx.objectStore(STORE);
    entries.forEach((e) => os.put(e));
    tx.oncomplete = () => resolve(entries.length);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}
