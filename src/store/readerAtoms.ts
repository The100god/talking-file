import { atom } from "jotai";
import {
  ParseProgress,
  ParsedPage,
  PlaybackState,
  ReaderTheme,
  ResumePosition,
  SpeechLang,
  StoredDocument,
  ToastMessage,
} from "@/types";

// Loading / parsing state
export const loadingAtom = atom<boolean>(false);
export const parseProgressAtom = atom<ParseProgress>({ status: "Processing your document…" });

// Document state
export const currentDocIdAtom = atom<string | null>(null);
export const pagesAtom = atom<ParsedPage[]>([]);
export const fileNameAtom = atom<string>("");
export const startPageAtom = atom<number>(1);
export const currentPageAtom = atom<number>(1);
export const recentDocsAtom = atom<StoredDocument[]>([]);

// Derived atom: sliced pages (based on startPage)
export const visiblePagesAtom = atom((get) => {
  const pages = get(pagesAtom);
  const startPage = get(startPageAtom);
  if (pages.length === 0) return [];
  const safeStart = Math.min(Math.max(1, startPage), pages.length);
  return pages.slice(safeStart - 1);
});

// Highlight & playback state
export type HighlightedWord = {
  page: number;
  start: number;
  end: number;
};

export const highlightedWordAtom = atom<HighlightedWord | null>(null);
export const playbackStateAtom = atom<PlaybackState>("idle");
export const resumePositionAtom = atom<ResumePosition | null>(null);

// Reader preferences
export const speechRateAtom = atom<number>(1);
export const speechLangAtom = atom<SpeechLang>("auto");
export const voiceURIAtom = atom<string>("");
export const readerThemeAtom = atom<ReaderTheme>("dark");
export const fontSizeAtom = atom<number>(18);
export const autoScrollAtom = atom<boolean>(true);

// Search
export const searchQueryAtom = atom<string>("");

// Toast notification
export const toastAtom = atom<ToastMessage | null>(null);
