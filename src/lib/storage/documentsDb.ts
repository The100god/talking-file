"use client";

import { ResumePosition, StoredDocument } from "@/types";

const DB_NAME = "talking_file_db";
const DB_VERSION = 1;
const STORE_NAME = "documents";
const MAX_DOCUMENTS = 15;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB is not supported in this browser."));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("lastOpenedAt", "lastOpenedAt", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Failed to open IndexedDB."));
  });
}

export async function saveDocument(doc: StoredDocument): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put(doc);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    // Trim oldest documents beyond MAX_DOCUMENTS
    const all = await listDocuments();
    if (all.length > MAX_DOCUMENTS) {
      const toDelete = all.slice(MAX_DOCUMENTS);
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      toDelete.forEach((d) => store.delete(d.id));
    }

    db.close();
  } catch {
    // Gracefully fail if storage is unavailable (e.g. private browsing restrictions)
  }
}

export async function listDocuments(): Promise<StoredDocument[]> {
  try {
    const db = await openDb();
    const docs = await new Promise<StoredDocument[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const request = store.getAll();
      request.onsuccess = () => resolve((request.result as StoredDocument[]) || []);
      request.onerror = () => reject(request.error);
    });
    db.close();

    return docs.sort((a, b) => b.lastOpenedAt - a.lastOpenedAt);
  } catch {
    return [];
  }
}

export async function updateDocumentResume(
  id: string,
  resumePosition: ResumePosition | null
): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(id);

      getReq.onsuccess = () => {
        const existing = getReq.result as StoredDocument | undefined;
        if (existing) {
          existing.resumePosition = resumePosition;
          existing.lastOpenedAt = Date.now();
          store.put(existing);
        }
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore storage errors
  }
}

export async function updateDocumentPages(
  id: string,
  pages: { page: number; text: string }[]
): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(id);

      getReq.onsuccess = () => {
        const existing = getReq.result as StoredDocument | undefined;
        if (existing) {
          existing.pages = pages;
          existing.wordCount = countWords(pages);
          existing.lastOpenedAt = Date.now();
          store.put(existing);
        }
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore storage errors
  }
}

export async function deleteDocument(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore storage errors
  }
}

export function countWords(pages: { text: string }[]): number {
  let count = 0;
  for (const p of pages) {
    const trimmed = p.text.trim();
    if (!trimmed) continue;
    count += trimmed.split(/\s+/).length;
  }
  return count;
}
