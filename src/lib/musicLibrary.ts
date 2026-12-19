/**
 * Uploaded music lives in IndexedDB, so a track the user added once is still
 * there on the next video and after a reload.
 */
export interface StoredTrack {
  id: string;
  name: string;
  type: string;
  blob: Blob;
  addedAt: number;
}

const DB_NAME = 'motion-ai-studio-audio';
const STORE = 'tracks';
const VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('indexeddb open failed'));
  });
}

function tx<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(STORE, mode);
        const request = run(transaction.objectStore(STORE));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('indexeddb request failed'));
        transaction.oncomplete = () => db.close();
      }),
  );
}

export async function listUploads(): Promise<StoredTrack[]> {
  try {
    const rows = await tx<StoredTrack[]>('readonly', (store) => store.getAll() as IDBRequest<StoredTrack[]>);
    return rows.sort((a, b) => b.addedAt - a.addedAt);
  } catch {
    return [];
  }
}

export async function saveUpload(file: File): Promise<StoredTrack | null> {
  const allowed = /audio\/(mpeg|mp3|wav|x-wav|wave|ogg|mp4|aac|m4a)/i;
  if (!allowed.test(file.type) && !/\.(mp3|wav|m4a|ogg|aac)$/i.test(file.name)) return null;
  const track: StoredTrack = {
    id: `up-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: file.name.replace(/\.[^.]+$/, '').slice(0, 60),
    type: file.type || 'audio/mpeg',
    blob: file,
    addedAt: Date.now(),
  };
  try {
    await tx('readwrite', (store) => store.put(track));
    return track;
  } catch {
    return null;
  }
}

export async function deleteUpload(id: string): Promise<void> {
  try {
    await tx('readwrite', (store) => store.delete(id));
  } catch {
    /* ignore */
  }
}
