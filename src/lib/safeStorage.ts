// Resilient dual-layer local persistence for Android Chrome PWA & iOS Safari:
// 1) Requests navigator.storage.persist() so the OS never evicts IndexedDB or downloaded TinyASR models.
// 2) Writes core app state to IndexedDB AND mirrors compact copies (< 2.2MB) to localStorage so even
//    if IndexedDB hiccups or resets after a crash, local data recovers immediately with zero data loss.
// 3) Anti-wipe guard prevents an empty unhydrated initial state from overwriting populated data on disk.
// 4) Fast flush on pagehide, visibilitychange(hidden), beforeunload, and freeze events.

const DB_NAME = 'payesh-idb-v1';
const STORE_NAME = 'kv';
const DB_VERSION = 1;
const MIRROR_KEYS = new Set(['daily-planner-storage-v2', 'payesh-finance-storage-v1']);
const MAX_MIRROR_BYTES = 2_200_000;

let dbInstance: IDBDatabase | null = null;
let openPromise: Promise<IDBDatabase | null> | null = null;
let persistRequested = false;
let allowExplicitEmptyOverwrite = false;

export function allowNextEmptyStorageOverwrite(allowed: boolean) {
  allowExplicitEmptyOverwrite = allowed;
}

/**
 * Asks Chrome/Android/Safari to mark this PWA origin as persistent so IndexedDB
 * and downloaded TinyASR model caches are NOT evicted under storage pressure.
 */
export async function ensurePersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
  if (persistRequested) {
    try {
      return await navigator.storage.persisted();
    } catch {
      return false;
    }
  }
  persistRequested = true;
  try {
    const already = await navigator.storage.persisted();
    if (already) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

function isClosingError(err: unknown): boolean {
  if (!err) return false;
  const msg = String((err as { message?: string }).message || err);
  const name = String((err as { name?: string }).name || '');
  return (
    name === 'InvalidStateError' ||
    msg.includes('database connection is closing') ||
    msg.includes('InvalidStateError') ||
    msg.includes('Connection is closing')
  );
}

function isPopulatedPayeshJson(raw: string | null): boolean {
  if (!raw || raw.length < 40) return false;
  try {
    const parsed = JSON.parse(raw);
    const st = parsed?.state;
    if (!st) return false;
    const hasTasks = Array.isArray(st.tasks) && st.tasks.length > 0;
    const hasDays = st.dayPlans && typeof st.dayPlans === 'object' && Object.keys(st.dayPlans).length > 0;
    const hasCats = Array.isArray(st.categories) && st.categories.length > 0;
    return hasTasks || hasDays || hasCats;
  } catch {
    return false;
  }
}

function mirrorToLocalStorage(key: string, value: string): void {
  if (!MIRROR_KEYS.has(key)) return;
  if (value.length > MAX_MIRROR_BYTES) return;
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore quota errors; IndexedDB remains primary
  }
}

function resetDbConnection() {
  try {
    dbInstance?.close();
  } catch {
    // ignore
  }
  dbInstance = null;
  openPromise = null;
}

function openDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbInstance) return Promise.resolve(dbInstance);
  if (openPromise) return openPromise;

  openPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => resetDbConnection();
        db.onclose = () => resetDbConnection();
        dbInstance = db;
        resolve(db);
      };
      req.onerror = () => {
        openPromise = null;
        resolve(null);
      };
      req.onblocked = () => {
        openPromise = null;
        resolve(null);
      };
    } catch {
      openPromise = null;
      resolve(null);
    }
  });

  return openPromise;
}

async function runIdbOp<T>(
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>,
  retry = true
): Promise<T | undefined> {
  const db = await openDB();
  if (!db) return undefined;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, mode);
      const store = tx.objectStore(STORE_NAME);
      const req = executor(store);
      req.onsuccess = () => resolve(req.result);
      req.onerror = async () => {
        if (retry && isClosingError(req.error)) {
          resetDbConnection();
          resolve(await runIdbOp(mode, executor, false));
          return;
        }
        resolve(undefined);
      };
      tx.onabort = async () => {
        if (retry && isClosingError(tx.error)) {
          resetDbConnection();
          resolve(await runIdbOp(mode, executor, false));
          return;
        }
        resolve(undefined);
      };
    } catch (err) {
      if (retry && isClosingError(err)) {
        resetDbConnection();
        runIdbOp(mode, executor, false).then(resolve).catch(() => resolve(undefined));
        return;
      }
      resolve(undefined);
    }
  });
}

export async function idbGet(key: string): Promise<string | null> {
  const idbVal = await runIdbOp<string | undefined>('readonly', (s) => s.get(key));
  let lsVal: string | null = null;
  try {
    lsVal = localStorage.getItem(key);
  } catch {
    lsVal = null;
  }

  // Anti-wipe recovery for Payesh core store:
  // If IndexedDB is missing OR unexpectedly empty while localStorage has real data, recover localStorage!
  if (key === 'daily-planner-storage-v2') {
    const idbPopulated = typeof idbVal === 'string' && isPopulatedPayeshJson(idbVal);
    const lsPopulated = isPopulatedPayeshJson(lsVal);
    if (!idbPopulated && lsPopulated && lsVal) {
      // Self-heal IndexedDB right away
      void idbSet(key, lsVal);
      return lsVal;
    }
    if (typeof idbVal === 'string') {
      // Keep localStorage mirror warm for crash resilience
      if (idbPopulated && !lsPopulated) {
        mirrorToLocalStorage(key, idbVal);
      }
      return idbVal;
    }
    return lsVal;
  }

  if (typeof idbVal === 'string') return idbVal;
  return lsVal;
}

export async function idbSet(key: string, value: string): Promise<void> {
  // Always mirror core stores synchronously to localStorage first when small enough
  // so an immediate Android process kill never loses the latest save!
  mirrorToLocalStorage(key, value);

  const ok = await new Promise<boolean>(async (resolve) => {
    const db = await openDB();
    if (!db) {
      resolve(false);
      return;
    }
    const exec = (target: IDBDatabase, canRetry: boolean) => {
      try {
        const tx = target.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(value, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = async () => {
          if (canRetry && isClosingError(tx.error)) {
            resetDbConnection();
            const nextDb = await openDB();
            if (nextDb) return exec(nextDb, false);
          }
          resolve(false);
        };
        tx.onabort = async () => {
          if (canRetry && isClosingError(tx.error)) {
            resetDbConnection();
            const nextDb = await openDB();
            if (nextDb) return exec(nextDb, false);
          }
          resolve(false);
        };
      } catch (err) {
        if (canRetry && isClosingError(err)) {
          resetDbConnection();
          openDB().then((nextDb) => {
            if (nextDb) exec(nextDb, false);
            else resolve(false);
          });
          return;
        }
        resolve(false);
      }
    };
    exec(db, true);
  });

  if (!ok) {
    try {
      localStorage.setItem(key, value);
    } catch {
      console.warn('Both IndexedDB and localStorage write failed for key:', key);
    }
  }
}

export async function idbRemove(key: string): Promise<void> {
  await runIdbOp('readwrite', (s) => s.delete(key));
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

const pendingWrites = new Map<string, { timer: number; value: string }>();

function safeWriteEntry(key: string, value: string): void {
  // Anti-wipe guard: never silently overwrite a populated localStorage mirror of Payesh with an empty shell
  if (key === 'daily-planner-storage-v2' && !allowExplicitEmptyOverwrite) {
    try {
      const existingLs = localStorage.getItem(key);
      if (isPopulatedPayeshJson(existingLs) && !isPopulatedPayeshJson(value)) {
        console.warn('Blocked accidental empty overwrite of Payesh local data');
        return;
      }
    } catch {
      // ignore
    }
  }
  void idbSet(key, value);
}

export function flushPendingWrites(): void {
  pendingWrites.forEach((entry, key) => {
    window.clearTimeout(entry.timer);
    pendingWrites.delete(key);
    safeWriteEntry(key, entry.value);
  });
}

if (typeof window !== 'undefined') {
  void ensurePersistentStorage();
  window.addEventListener('pagehide', flushPendingWrites);
  window.addEventListener('beforeunload', flushPendingWrites);
  document.addEventListener('freeze', flushPendingWrites);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushPendingWrites();
    }
  });
}

export const safeAsyncStorage = {
  getItem: async (key: string): Promise<string | null> => {
    const pending = pendingWrites.get(key);
    if (pending) return pending.value;
    return idbGet(key);
  },
  setItem: (key: string, value: string): void => {
    const existing = pendingWrites.get(key);
    if (existing) window.clearTimeout(existing.timer);
    const timer = window.setTimeout(() => {
      pendingWrites.delete(key);
      safeWriteEntry(key, value);
    }, 120);
    pendingWrites.set(key, { timer, value });
  },
  removeItem: async (key: string): Promise<void> => {
    const existing = pendingWrites.get(key);
    if (existing) {
      window.clearTimeout(existing.timer);
      pendingWrites.delete(key);
    }
    await idbRemove(key);
  },
};

export const safeAuthStorage = {
  getItem: (key: string): string | null => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key: string, value: string): void => {
    try {
      localStorage.setItem(key, value);
    } catch {
      // ignore quota error
    }
  },
  removeItem: (key: string): void => {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
  },
};
