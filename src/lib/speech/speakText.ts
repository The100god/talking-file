"use client";

import { getDefaultStore } from "jotai";
import { splitMixedText } from "./splitMixedText";
import {
  currentPageAtom,
  highlightedWordAtom,
  playbackStateAtom,
  resumePositionAtom,
} from "@/store/readerAtoms";
import { Chunk, ParsedPage, ResumePosition, SpeechLang } from "@/types";

let queue: { utter: SpeechSynthesisUtterance; chunk: Chunk; baseOffset: number }[] = [];
let currentIndex = 0;
let isCancelledByUser = false;
let sessionId = 0;

let selectedLang: SpeechLang = "auto";
let selectedVoiceURI = "";
let baseRate = 1;

let activePages: ParsedPage[] = [];
let currentPosition: ResumePosition = { page: 1, charOffset: 0 };
let onPositionChangeCallback: ((pos: ResumePosition) => void) | null = null;

const store = getDefaultStore();

// ---------------- SETTINGS ----------------
export function setSpeechLanguage(lang: SpeechLang) {
  selectedLang = lang;
}

export function setSpeechRate(rate: number) {
  baseRate = rate;
}

export function setSpeechVoiceURI(uri: string) {
  selectedVoiceURI = uri;
}

export function setOnPositionChange(cb: ((pos: ResumePosition) => void) | null) {
  onPositionChangeCallback = cb;
}

export function getCurrentPosition(): ResumePosition {
  return currentPosition;
}

// ---------------- VOICES ----------------
export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  return window.speechSynthesis.getVoices();
}

function getVoice(lang: "hi" | "en"): SpeechSynthesisVoice | null {
  const voices = getAvailableVoices();
  if (voices.length === 0) return null;

  if (selectedVoiceURI) {
    const preferred = voices.find((v) => v.voiceURI === selectedVoiceURI);
    if (preferred) {
      // Only force preferred voice if language matches or user explicitly chose a language
      if (selectedLang !== "auto" || preferred.lang.toLowerCase().startsWith(lang)) {
        return preferred;
      }
    }
  }

  if (lang === "hi") {
    return (
      voices.find((v) => v.lang === "hi-IN") ||
      voices.find((v) => v.lang.startsWith("hi")) ||
      null
    );
  }

  return (
    voices.find((v) => v.lang === "en-IN") ||
    voices.find((v) => v.lang === "en-US") ||
    voices.find((v) => v.lang.startsWith("en")) ||
    null
  );
}

// ---------------- HELPERS ----------------
function buildChunksFromPosition(
  pages: ParsedPage[],
  startPageNum: number,
  startCharOffset: number
): { chunk: Chunk; baseOffset: number }[] {
  const startIdx = pages.findIndex((p) => p.page >= startPageNum);
  const targetPages = startIdx >= 0 ? pages.slice(startIdx) : pages;

  const result: { chunk: Chunk; baseOffset: number }[] = [];

  for (let i = 0; i < targetPages.length; i++) {
    const p = targetPages[i];
    const isStartPage = p.page === startPageNum;
    const offset = isStartPage ? Math.max(0, Math.min(startCharOffset, p.text.length)) : 0;
    const textSlice = p.text.slice(offset);

    if (!textSlice.trim()) continue;

    const pageChunks =
      selectedLang === "auto"
        ? splitMixedText(textSlice, p.page)
        : [
            {
              text: textSlice,
              lang: selectedLang,
              page: p.page,
              startOffset: 0,
            },
          ];

    for (const chunk of pageChunks) {
      result.push({ chunk, baseOffset: offset });
    }
  }

  return result;
}

function emitPosition(page: number, charOffset: number) {
  currentPosition = { page, charOffset };
  store.set(resumePositionAtom, currentPosition);
  store.set(currentPageAtom, page);
  onPositionChangeCallback?.(currentPosition);
}

// ---------------- CORE PLAYBACK ----------------
export function speakPages(
  pages: ParsedPage[],
  options?: { startPage?: number; startCharOffset?: number }
) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  if (pages.length === 0) return;

  activePages = pages;
  const startPage = options?.startPage ?? pages[0].page;
  const startCharOffset = options?.startCharOffset ?? 0;

  // Cancel any in-flight utterances without marking user stop
  sessionId++;
  const activeSession = sessionId;
  isCancelledByUser = false;
  window.speechSynthesis.cancel();

  const prepared = buildChunksFromPosition(pages, startPage, startCharOffset);
  if (prepared.length === 0) {
    store.set(playbackStateAtom, "idle");
    store.set(highlightedWordAtom, null);
    return;
  }

  currentIndex = 0;
  emitPosition(prepared[0].chunk.page, prepared[0].baseOffset + prepared[0].chunk.startOffset);

  queue = prepared.map(({ chunk, baseOffset }) => {
    const utter = new SpeechSynthesisUtterance(chunk.text);
    utter.rate =
      chunk.lang === "hi"
        ? Math.min(baseRate * 1.25, 2.5)
        : Math.min(Math.max(baseRate, 0.5), 2.5);

    const voice = getVoice(chunk.lang);
    if (voice) {
      utter.voice = voice;
      utter.lang = voice.lang;
    } else {
      utter.lang = chunk.lang === "hi" ? "hi-IN" : "en-US";
    }

    utter.onboundary = (event) => {
      if (sessionId !== activeSession || isCancelledByUser) return;

      const absoluteStart = baseOffset + chunk.startOffset + event.charIndex;

      if (event.name === "word") {
        const end = event.charLength
          ? absoluteStart + event.charLength
          : absoluteStart + 1;

        store.set(highlightedWordAtom, {
          page: chunk.page,
          start: absoluteStart,
          end,
        });
        emitPosition(chunk.page, absoluteStart);
        return;
      }

      if (chunk.lang === "hi" && event.name === "sentence") {
        const end = absoluteStart + (event.charLength ?? 60);
        store.set(highlightedWordAtom, {
          page: chunk.page,
          start: absoluteStart,
          end,
        });
        emitPosition(chunk.page, absoluteStart);
      }
    };

    return { utter, chunk, baseOffset };
  });

  store.set(playbackStateAtom, "playing");
  playFromIndex(activeSession);
}

function playFromIndex(activeSession: number) {
  if (sessionId !== activeSession || isCancelledByUser) return;

  if (currentIndex >= queue.length) {
    store.set(playbackStateAtom, "idle");
    store.set(highlightedWordAtom, null);
    currentPosition = activePages.length > 0 ? { page: activePages[0].page, charOffset: 0 } : { page: 1, charOffset: 0 };
    store.set(resumePositionAtom, null);
    onPositionChangeCallback?.(currentPosition);
    return;
  }

  const item = queue[currentIndex];
  const { utter, chunk, baseOffset } = item;

  emitPosition(chunk.page, baseOffset + chunk.startOffset);

  utter.onend = () => {
    if (sessionId !== activeSession || isCancelledByUser) return;
    currentIndex++;
    playFromIndex(activeSession);
  };

  utter.onerror = (event) => {
    if (sessionId !== activeSession || isCancelledByUser) return;
    // Ignore interrupted/canceled errors caused by stop/seek
    if (event.error === "interrupted" || event.error === "canceled") return;
    currentIndex++;
    playFromIndex(activeSession);
  };

  window.speechSynthesis.speak(utter);
}

// ---------------- CONTROLS ----------------
export function pauseSpeech() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  sessionId++;
  isCancelledByUser = true;
  window.speechSynthesis.cancel();
  store.set(playbackStateAtom, "paused");
}

export function resumeSpeech(pages: ParsedPage[]) {
  const pos = store.get(resumePositionAtom) ?? currentPosition;
  const targetPages = pages.length > 0 ? pages : activePages;
  if (targetPages.length === 0) return;

  speakPages(targetPages, {
    startPage: pos.page,
    startCharOffset: pos.charOffset,
  });
}

export function updateRateLive(rate: number, pages: ParsedPage[]) {
  baseRate = rate;
  const state = store.get(playbackStateAtom);
  if (state === "playing") {
    const pos = store.get(resumePositionAtom) ?? currentPosition;
    speakPages(pages, {
      startPage: pos.page,
      startCharOffset: pos.charOffset,
    });
  }
}

export function stopSpeech(clearHighlight = true) {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    sessionId++;
    isCancelledByUser = true;
    window.speechSynthesis.cancel();
  }

  store.set(playbackStateAtom, "idle");
  if (clearHighlight) {
    store.set(highlightedWordAtom, null);
    queue = [];
    currentIndex = 0;
  }
}

export function jumpToPageAndSpeak(pages: ParsedPage[], pageNumber: number) {
  speakPages(pages, { startPage: pageNumber, startCharOffset: 0 });
}

export function jumpToOffsetAndSpeak(
  pages: ParsedPage[],
  pageNumber: number,
  charOffset: number
) {
  speakPages(pages, { startPage: pageNumber, startCharOffset: charOffset });
}
