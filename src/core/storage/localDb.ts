import type { OryviaWorkspaceState } from '../types';

const DB_NAME = 'oryvia_desktop_blobs';
const DB_VERSION = 1;
const STORE_NAME = 'assets';
const WORKSPACE_STORAGE_KEY = 'oryvia_workspace_state_v1';

function openBlobDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveBlobAsset(key: string, blob: Blob): Promise<void> {
  const db = await openBlobDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(blob, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getBlobAsset(key: string): Promise<Blob | null> {
  const db = await openBlobDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(key);
    req.onsuccess = () => resolve((req.result as Blob) || null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteBlobAsset(key: string): Promise<void> {
  const db = await openBlobDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function loadWorkspaceState(): Partial<OryviaWorkspaceState> | null {
  try {
    const raw = localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<OryviaWorkspaceState>;
  } catch {
    return null;
  }
}

export function saveWorkspaceState(state: OryviaWorkspaceState): void {
  try {
    localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Failed to persist ORYVIA workspace locally:', err);
  }
}

export function exportWorkspaceJson(state: OryviaWorkspaceState): string {
  return JSON.stringify(
    {
      app: 'ORYVIA',
      exportedAt: new Date().toISOString(),
      version: 1,
      data: state,
    },
    null,
    2,
  );
}

export function parseImportedWorkspaceJson(raw: string): Partial<OryviaWorkspaceState> {
  const parsed = JSON.parse(raw) as { app?: string; data?: Partial<OryviaWorkspaceState> };
  if (!parsed || typeof parsed !== 'object' || !parsed.data) {
    throw new Error('Invalid ORYVIA backup file format.');
  }
  return parsed.data;
}
