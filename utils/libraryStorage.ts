"use client";

import { DocumentStats, LibraryDocument, ParsedPage } from "@/types";
import { detectLang } from "./detectLanguage";

const LIBRARY_KEY = "talking_file_library";
const RECENT_KEY = "talking_file_last_read";

/**
 * Compute document stats: pages, words, duration, language
 */
export function calculateDocumentStats(pages: ParsedPage[]): DocumentStats {
  const pageCount = pages.length;
  let wordCount = 0;
  let combinedText = "";

  for (const page of pages) {
    const text = page.text || "";
    combinedText += " " + text;
    const words = text.trim().split(/\s+/).filter((w) => w.length > 0);
    wordCount += words.length;
  }

  // Average reading / listening speed: ~150 words per minute
  const estimatedDurationMinutes = Math.max(1, Math.ceil(wordCount / 150));
  const detectedLangCode = detectLang(combinedText);
  const detectedLanguage = detectedLangCode === "hi" ? "Hindi" : "English";

  return {
    pageCount,
    wordCount,
    estimatedDurationMinutes,
    detectedLanguage,
  };
}

/**
 * Get all library documents stored locally
 */
export function getLibraryDocuments(): LibraryDocument[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LIBRARY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (err) {
    console.error("Failed to load library from storage", err);
    return [];
  }
}

/**
 * Save or update a document in the library
 */
export function saveLibraryDocument(doc: LibraryDocument): LibraryDocument[] {
  if (typeof window === "undefined") return [];
  try {
    const existing = getLibraryDocuments();
    const index = existing.findIndex((d) => d.id === doc.id || d.name === doc.name);
    
    let updated: LibraryDocument[];
    if (index >= 0) {
      existing[index] = {
        ...existing[index],
        ...doc,
        updatedAt: Date.now(),
      };
      updated = existing;
    } else {
      updated = [doc, ...existing];
    }

    localStorage.setItem(LIBRARY_KEY, JSON.stringify(updated));
    return updated;
  } catch (err) {
    console.error("Failed to save document to library", err);
    return [];
  }
}

/**
 * Update progress for a specific document ID
 */
export function updateDocumentProgress(
  docId: string,
  page: number,
  wordIndex: number
): LibraryDocument | null {
  if (typeof window === "undefined") return null;
  try {
    const library = getLibraryDocuments();
    const doc = library.find((d) => d.id === docId);
    if (!doc) return null;

    const totalPages = doc.pages.length || 1;
    const progressPercentage = Math.min(100, Math.round((page / totalPages) * 100));

    const updatedDoc: LibraryDocument = {
      ...doc,
      lastReadPage: page,
      lastWordIndex: wordIndex,
      progressPercentage,
      updatedAt: Date.now(),
    };

    saveLibraryDocument(updatedDoc);
    localStorage.setItem(RECENT_KEY, JSON.stringify({ docId, page, wordIndex, title: doc.name }));

    return updatedDoc;
  } catch (err) {
    console.error("Failed to update document progress", err);
    return null;
  }
}

/**
 * Delete a document from the local library
 */
export function deleteLibraryDocument(docId: string): LibraryDocument[] {
  if (typeof window === "undefined") return [];
  try {
    const existing = getLibraryDocuments();
    const filtered = existing.filter((d) => d.id !== docId);
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(filtered));

    // Clear recent key if it matched deleted doc
    const recent = localStorage.getItem(RECENT_KEY);
    if (recent) {
      const parsed = JSON.parse(recent);
      if (parsed.docId === docId) {
        localStorage.removeItem(RECENT_KEY);
      }
    }

    return filtered;
  } catch (err) {
    console.error("Failed to delete document from library", err);
    return [];
  }
}

/**
 * Get most recently read document
 */
export function getMostRecentDocument(): LibraryDocument | null {
  const library = getLibraryDocuments();
  if (library.length === 0) return null;

  // Sort by updatedAt descending
  return [...library].sort((a, b) => b.updatedAt - a.updatedAt)[0] || null;
}
