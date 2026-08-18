"use client";

import { getDefaultStore } from "jotai";
import { splitMixedText } from "./splitMixedText";
import { activeDocumentAtom, highlightedWordAtom } from "@/store/readerAtoms";
import { updateDocumentProgress } from "./libraryStorage";
import { Chunk } from "@/types";

export type SpeechLang = "auto" | "en" | "hi";

let queue: SpeechSynthesisUtterance[] = [];
let currentIndex = 0;
let isPaused = false;
let selectedLang: SpeechLang = "auto";
let baseRate = 1;
let currentSessionId = 0;

const store = getDefaultStore();

// ---------------- SETTINGS ----------------
export function setSpeechLanguage(lang: SpeechLang) {
  selectedLang = lang;
}

export function setSpeechRate(rate: number) {
  baseRate = rate;
}

// ---------------- VOICES ----------------
function getVoice(lang: "hi" | "en") {
  if (typeof window === "undefined" || !window.speechSynthesis) return null;
  const voices = speechSynthesis.getVoices();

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

function isEnglishOnly(text: string) {
  return !/[\u0900-\u097F]/.test(text);
}

// ---------------- SPEAK ----------------
export function speakPages(
  pages: { page: number; text: string }[],
  resume = false,
  startWordIndex = 0
) {
  // Always stop existing speech completely and bump session ID to cancel pending async callbacks!
  stopSpeech(!resume);

  const sessionId = ++currentSessionId;

  if (!resume) {
    currentIndex = 0;
    isPaused = false;
    const activeDoc = store.get(activeDocumentAtom);
    if (activeDoc?.id) {
      localStorage.setItem(
        "speechProgress",
        JSON.stringify({ docId: activeDoc.id, page: pages[0]?.page || 1, wordIndex: 0 })
      );
    } else {
      localStorage.removeItem("speechProgress");
    }
  }

  // prepare chunks for all pages
  const allChunks: { chunk: Chunk; pageIdx: number }[] = [];
  pages.forEach((p, pageIdx) => {
    const chunks =
      selectedLang === "auto"
        ? splitMixedText(p.text, p.page)
        : [
            {
              text: p.text,
              lang: selectedLang,
              page: p.page,
              startOffset: 0,
            },
          ];
    chunks.forEach((c) => allChunks.push({ chunk: c, pageIdx }));
  });

  if (allChunks.length === 0) return;

  // If resuming, find target chunk and initial offset
  let targetIdx = 0;
  let initialChunkOffset = 0;

  if (resume && startWordIndex > 0) {
    for (let i = 0; i < allChunks.length; i++) {
      const { chunk } = allChunks[i];
      const chunkLen = chunk.text.length;
      if (chunk.startOffset <= startWordIndex && startWordIndex < chunk.startOffset + chunkLen) {
        targetIdx = i;
        initialChunkOffset = startWordIndex - chunk.startOffset;
        break;
      }
    }
  }

  currentIndex = targetIdx;

  queue = allChunks.map(({ chunk }, idx) => {
    let textToSpeak = chunk.text;
    let initialOffsetForUtter = 0;

    if (resume && idx === targetIdx && initialChunkOffset > 0) {
      textToSpeak = chunk.text.slice(initialChunkOffset);
      initialOffsetForUtter = initialChunkOffset;
    }

    const utter = new SpeechSynthesisUtterance(textToSpeak);
    utter.rate = chunk.lang === "hi" ? Math.min(baseRate * 1.3, 2.5) : baseRate;

    const voice = getVoice(chunk.lang);
    if (voice) {
      utter.voice = voice;
      utter.lang = voice.lang;
    }

    utter.onboundary = (event) => {
      // Ignore callbacks from previous/cancelled sessions
      if (sessionId !== currentSessionId) return;

      const absoluteStart = chunk.startOffset + initialOffsetForUtter + event.charIndex;

      if (chunk.lang === "en" && event.name === "word") {
        const end = event.charLength ? absoluteStart + event.charLength : absoluteStart + 1;

        store.set(highlightedWordAtom, {
          page: chunk.page,
          start: absoluteStart,
          end,
        });

        saveResume(chunk.page, absoluteStart);
        return;
      }

      // SENTENCE fallback (Hindi)
      if (chunk.lang === "hi" && event.name === "sentence") {
        const end = absoluteStart + (event.charLength ?? 60);

        store.set(highlightedWordAtom, {
          page: chunk.page,
          start: absoluteStart,
          end,
        });

        saveResume(chunk.page, absoluteStart);
      }
    };

    utter.onend = () => {
      // Ignore callbacks from previous/cancelled sessions
      if (sessionId !== currentSessionId) return;

      store.set(highlightedWordAtom, null);
      currentIndex++;
      playFromIndex(sessionId);
    };

    utter.onerror = () => {
      if (sessionId !== currentSessionId) return;
      store.set(highlightedWordAtom, null);
    };

    return utter;
  });

  playFromIndex(sessionId);
}

function playFromIndex(sessionId: number) {
  if (sessionId !== currentSessionId || currentIndex >= queue.length || isPaused) return;

  const utter = queue[currentIndex];
  if (!utter) return;

  if (typeof window !== "undefined" && window.speechSynthesis) {
    speechSynthesis.speak(utter);
  }
}

// ---------------- CONTROLS ----------------
export function pauseSpeech() {
  isPaused = true;
  currentSessionId++;
  if (typeof window !== "undefined" && window.speechSynthesis) {
    speechSynthesis.cancel();
  }
}

export function resumeSpeech(pages: { page: number; text: string }[]) {
  const activeDoc = store.get(activeDocumentAtom);
  const raw = localStorage.getItem("speechProgress");

  let targetDocId = activeDoc?.id || "";
  let page = activeDoc?.lastReadPage || pages[0]?.page || 1;
  let wordIndex = activeDoc?.lastWordIndex || 0;

  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      // Strictly require matching document ID
      if (parsed.docId && parsed.docId === targetDocId) {
        page = parsed.page ?? page;
        wordIndex = parsed.wordIndex ?? wordIndex;
      }
    } catch (e) {
      console.error("Failed to parse speech progress", e);
    }
  }

  isPaused = false;
  // Pass full pages array and starting word index for exact offset alignment
  speakPages(pages, true, wordIndex);
}

export function stopSpeech(clear = true) {
  currentSessionId++;

  // Nullify event listeners on old queue items to prevent browser cleanup triggers
  queue.forEach((u) => {
    u.onend = null;
    u.onboundary = null;
    u.onerror = null;
  });
  queue = [];
  currentIndex = 0;
  isPaused = false;

  if (typeof window !== "undefined" && window.speechSynthesis) {
    speechSynthesis.cancel();
  }

  store.set(highlightedWordAtom, null);

  if (clear) {
    localStorage.removeItem("speechProgress");
  }
}

// ---------------- STORAGE ----------------
function saveResume(page: number, wordIndex: number) {
  const activeDoc = store.get(activeDocumentAtom);
  const docId = activeDoc?.id || "";
  if (!docId) return;

  localStorage.setItem("speechProgress", JSON.stringify({ docId, page, wordIndex }));
  updateDocumentProgress(docId, page, wordIndex);
}

export function loadProgress() {
  const raw = localStorage.getItem("speechProgress");
  if (!raw) return;

  try {
    const data = JSON.parse(raw);
    baseRate = data.rate ?? 1;
    selectedLang = data.lang ?? "auto";
  } catch (e) {
    console.error("Failed to load progress", e);
  }
}
