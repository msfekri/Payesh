// iOS Safari-safe IndexedDB key-value wrapper with automatic reopen on
// InvalidStateError / "The database connection is closing", plus localStorage fallback
// and debounced async writes so UI taps on mobile remain instant.

const DB_NAME = 'payesh-idb-v1';
const STORE_NAME = 'kv';
const DB_VERSION = 1;

let dbInstance: IDBDatabase | null = null;
let openPromise: Promise<IDBDatabase | null> | null = null;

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
        db.onversionchange = () => {
          resetDbConnection();
        };
        db.onclose = () => {
          resetDbConnection();
        };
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
  const val = await runIdbOp<string | undefined>('readonly', (s) => s.get(key));
  if (typeof val === 'string') return val;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export async function idbSet(key: string, value: string): Promise<void> {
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

  // Fallback to localStorage only if IndexedDB fails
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

// Debounced async StateStorage for Zustand persist
// Prevents blocking the main thread on rapid mobile clicks & tab switches.
const pendingWrites = new Map<string, { timer: number; value: string }>();

export function flushPendingWrites(): void {
  pendingWrites.forEach((entry, key) => {
    window.clearTimeout(entry.timer);
    pendingWrites.delete(key);
    void idbSet(key, entry.value);
  });
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushPendingWrites);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushPendingWrites();
    }
  });
}

export const safeAsyncStorage = {
  getItem: async (key: string): Promise<string | null> => {
    // If there is a pending write in memory, return it immediately
    const pending = pendingWrites.get(key);
    if (pending) return pending.value;
    return idbGet(key);
  },
  setItem: (key: string, value: string): void => {
    const existing = pendingWrites.get(key);
    if (existing) window.clearTimeout(existing.timer);
    const timer = window.setTimeout(() => {
      pendingWrites.delete(key);
      void idbSet(key, value);
    }, 350);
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

// Lightweight synchronous storage adapter for Supabase Auth (iOS Safari safe)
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
