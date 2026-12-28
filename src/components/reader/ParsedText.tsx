"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAtom } from "jotai";
import { ParsedTextProps } from "@/types";
import {
  jumpToOffsetAndSpeak,
  jumpToPageAndSpeak,
  pauseSpeech,
  resumeSpeech,
  speakPages,
  stopSpeech,
  updateRateLive,
} from "@/lib/speech/speakText";
import AudioBar from "./AudioBar";
import {
  autoScrollAtom,
  currentPageAtom,
  fontSizeAtom,
  highlightedWordAtom,
  playbackStateAtom,
  readerThemeAtom,
  resumePositionAtom,
  searchQueryAtom,
  speechRateAtom,
} from "@/store/readerAtoms";

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function renderWithSearchAndConfidence(
  text: string,
  query: string,
  lowConfWords: Set<string> | null
): React.ReactNode {
  const trimmed = query.trim();

  if (trimmed) {
    const regex = new RegExp(`(${escapeRegExp(trimmed)})`, "gi");
    const parts = text.split(regex);
    return parts.map((part, i) =>
      part.toLowerCase() === trimmed.toLowerCase() ? (
        <mark key={i} className="bg-sky-300 text-slate-950 rounded px-0.5">
          {part}
        </mark>
      ) : (
        part
      )
    );
  }

  if (!lowConfWords || lowConfWords.size === 0) return text;

  const tokens = text.split(/(\s+)/);
  return tokens.map((token, i) => {
    const normalized = token.trim().replace(/^[^a-zA-Z0-9\u0900-\u097F]+|[^a-zA-Z0-9\u0900-\u097F]+$/g, "").toLowerCase();
    if (normalized && lowConfWords.has(normalized)) {
      return (
        <span
          key={i}
          className="underline decoration-wavy decoration-amber-400 underline-offset-4"
          title="Low OCR confidence — click Edit text to double-check"
        >
          {token}
        </span>
      );
    }
    return token;
  });
}

export default function ParsedText({
  pages,
  sourceImageUrl,
  onUpdatePageText,
}: ParsedTextProps) {
  const [speechRate, setSpeechRate] = useAtom(speechRateAtom);
  const [highlight] = useAtom(highlightedWordAtom);
  const [playbackState] = useAtom(playbackStateAtom);
  const [currentPage, setCurrentPage] = useAtom(currentPageAtom);
  const [resumePosition] = useAtom(resumePositionAtom);
  const [theme] = useAtom(readerThemeAtom);
  const [fontSize] = useAtom(fontSizeAtom);
  const [autoScroll] = useAtom(autoScrollAtom);
  const [searchQuery] = useAtom(searchQueryAtom);

  const [editingPage, setEditingPage] = useState<number | null>(null);
  const [draftText, setDraftText] = useState("");
  const [showLowConf, setShowLowConf] = useState(true);

  const hasAnyLowConf = useMemo(
    () =>
      pages.some((p) => (p.ocrWords ?? []).some((w) => w.confidence < 70)),
    [pages]
  );

  const pageRefs = useRef<Record<number, HTMLDivElement | null>>({});

  // Track visible page on scroll when not actively speaking
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (playbackState === "playing") return;
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const page = Number(entry.target.getAttribute("data-page"));
            if (!Number.isNaN(page)) setCurrentPage(page);
          }
        });
      },
      { root: null, threshold: 0.25 }
    );

    Object.values(pageRefs.current).forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [pages, playbackState, setCurrentPage]);

  // Auto-scroll to actively spoken word
  useEffect(() => {
    if (!highlight || !autoScroll) return;
    const el = document.querySelector("mark[data-active-word='true']");
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [highlight, autoScroll]);

  // Keyboard shortcuts: Space (play/pause), Escape (stop), ArrowLeft/Right (prev/next page)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isTyping || pages.length === 0) return;

      if (e.code === "Space") {
        e.preventDefault();
        if (playbackState === "playing") {
          pauseSpeech();
        } else if (playbackState === "paused") {
          resumeSpeech(pages);
        } else {
          speakPages(pages, {
            startPage: resumePosition?.page ?? currentPage,
            startCharOffset: resumePosition?.charOffset ?? 0,
          });
        }
      } else if (e.key === "Escape" && playbackState !== "idle") {
        stopSpeech();
      } else if (e.key === "ArrowLeft") {
        const idx = pages.findIndex((p) => p.page === currentPage);
        if (idx > 0) jumpToPageAndSpeak(pages, pages[idx - 1].page);
      } else if (e.key === "ArrowRight") {
        const idx = pages.findIndex((p) => p.page === currentPage);
        if (idx >= 0 && idx < pages.length - 1) {
          jumpToPageAndSpeak(pages, pages[idx + 1].page);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [pages, playbackState, currentPage, resumePosition]);

  const currentPageIndex = useMemo(() => {
    const idx = pages.findIndex((p) => p.page === currentPage);
    return idx >= 0 ? idx : 0;
  }, [pages, currentPage]);

  const progressPercent =
    pages.length > 0 ? ((currentPageIndex + 1) / pages.length) * 100 : 0;

  const themeClasses =
    theme === "light"
      ? "bg-white/95 text-slate-900 border-gray-300"
      : theme === "sepia"
        ? "bg-[#f4ecd8] text-[#3f3121] border-[#d8c7a3]"
        : "bg-slate-950/75 text-slate-100 border-white/15";

  const pageLabelClass =
    theme === "light"
      ? "text-slate-500 border-gray-200"
      : theme === "sepia"
        ? "text-[#7a6244] border-[#d8c7a3]"
        : "text-slate-400 border-white/10";

  const handleParagraphClick = (pageNumber: number) => {
    const selection = window.getSelection();
    let offset = 0;

    if (selection && selection.rangeCount > 0 && selection.isCollapsed) {
      const range = selection.getRangeAt(0);
      const container = pageRefs.current[pageNumber]?.querySelector("[data-page-text]");
      if (container && container.contains(range.startContainer)) {
        const preRange = range.cloneRange();
        preRange.selectNodeContents(container);
        preRange.setEnd(range.startContainer, range.startOffset);
        offset = preRange.toString().length;
      }
    }

    jumpToOffsetAndSpeak(pages, pageNumber, offset);
  };

  const handlePrevPage = () => {
    if (currentPageIndex > 0) {
      jumpToPageAndSpeak(pages, pages[currentPageIndex - 1].page);
    }
  };

  const handleNextPage = () => {
    if (currentPageIndex < pages.length - 1) {
      jumpToPageAndSpeak(pages, pages[currentPageIndex + 1].page);
    }
  };

  return (
    <div className="flex flex-col mt-2 w-full">
      <div
        className={`px-5 sm:px-8 py-6 sm:py-8 leading-relaxed rounded-2xl border shadow-lg mt-2 mb-28 transition-colors ${themeClasses}`}
        style={{ fontSize: `${fontSize}px` }}
      >
        <div
          className={`flex flex-wrap items-center justify-between gap-3 text-xs pb-4 mb-6 border-b ${pageLabelClass}`}
        >
          <p className="opacity-85">
            Tip: Click anywhere in the text to start reading from that spot. Press{" "}
            <kbd className="px-1.5 py-0.5 rounded border border-current/25 bg-current/10 font-mono text-[11px]">
              Space
            </kbd>{" "}
            to play/pause.
          </p>
          {hasAnyLowConf && (
            <label className="inline-flex items-center gap-2 cursor-pointer select-none shrink-0 font-medium">
              <input
                type="checkbox"
                checked={showLowConf}
                onChange={(e) => setShowLowConf(e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-amber-400 cursor-pointer"
              />
              <span className="underline decoration-wavy decoration-amber-400 underline-offset-4">
                Highlight uncertain words
              </span>
            </label>
          )}
        </div>

        <div className="space-y-10">
        {pages.map((p) => {
          const isActivePage = highlight && highlight.page === p.page;
          const lowConfSet =
            showLowConf && p.ocrWords
              ? new Set(
                  p.ocrWords
                    .filter((w) => w.confidence < 70)
                    .map((w) =>
                      w.text
                        .trim()
                        .replace(/^[^a-zA-Z0-9\u0900-\u097F]+|[^a-zA-Z0-9\u0900-\u097F]+$/g, "")
                        .toLowerCase()
                    )
                    .filter(Boolean)
                )
              : null;

          return (
            <div
              key={p.page}
              ref={(el) => {
                pageRefs.current[p.page] = el;
              }}
              data-page={p.page}
              className="scroll-mt-36"
            >
              <div
                className={`flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider mb-3 pb-1 border-b ${pageLabelClass}`}
              >
                <span>Page {p.page}</span>
                <div className="flex items-center gap-2 shrink-0">
                  {onUpdatePageText && editingPage !== p.page && (
                    <button
                      type="button"
                      onClick={() => {
                        stopSpeech();
                        setEditingPage(p.page);
                        setDraftText(p.text);
                      }}
                      title="Edit text"
                      aria-label={`Edit text for page ${p.page}`}
                      className="px-2.5 py-1 rounded-lg border border-current/20 hover:bg-current/10 text-xs font-medium normal-case cursor-pointer transition inline-flex items-center gap-1"
                    >
                      <span aria-hidden="true">✎</span>
                      <span className="hidden sm:inline">Edit text</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => jumpToPageAndSpeak(pages, p.page)}
                    title="Read from here"
                    aria-label={`Read from page ${p.page}`}
                    className="px-2.5 py-1 rounded-lg border border-current/20 hover:bg-current/10 text-xs font-medium normal-case cursor-pointer transition inline-flex items-center gap-1"
                  >
                    <span aria-hidden="true">▶</span>
                    <span className="hidden sm:inline">Read from here</span>
                  </button>
                </div>
              </div>

              {editingPage === p.page ? (
                <div className="space-y-3">
                  <div
                    className={`grid gap-3 ${
                      sourceImageUrl ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1"
                    }`}
                  >
                    {sourceImageUrl && (
                      <div className="rounded-xl overflow-hidden border border-gray-300 bg-slate-900 flex items-center justify-center p-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={sourceImageUrl}
                          alt={`Original image for page ${p.page}`}
                          className="max-h-80 w-auto object-contain rounded"
                        />
                      </div>
                    )}
                    <textarea
                      value={draftText}
                      onChange={(e) => setDraftText(e.target.value)}
                      rows={Math.max(6, p.text.split("\n").length + 2)}
                      className="w-full p-3 rounded-xl border border-sky-400 bg-white text-slate-900 text-base leading-relaxed focus:outline-none focus:ring-2 focus:ring-sky-400"
                      aria-label={`Edit text for page ${p.page}`}
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingPage(null)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium border border-gray-300 bg-white text-slate-700 hover:bg-gray-100 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const trimmed = draftText.trim();
                        if (trimmed && onUpdatePageText) {
                          onUpdatePageText(p.page, trimmed);
                        }
                        setEditingPage(null);
                      }}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 text-white hover:bg-emerald-600 cursor-pointer"
                    >
                      Save changes
                    </button>
                  </div>
                </div>
              ) : (
                <p
                  data-page-text="true"
                  onClick={() => handleParagraphClick(p.page)}
                  className="whitespace-pre-line cursor-pointer select-text"
                >
                  {isActivePage ? (
                    <>
                      {renderWithSearchAndConfidence(
                        p.text.slice(0, highlight.start),
                        searchQuery,
                        lowConfSet
                      )}
                      <mark
                        data-active-word="true"
                        className="bg-amber-300 text-slate-950 px-0.5 rounded transition-colors"
                      >
                        {p.text.slice(highlight.start, highlight.end)}
                      </mark>
                      {renderWithSearchAndConfidence(
                        p.text.slice(highlight.end),
                        searchQuery,
                        lowConfSet
                      )}
                    </>
                  ) : (
                    renderWithSearchAndConfidence(p.text, searchQuery, lowConfSet)
                  )}
                </p>
              )}
            </div>
          );
        })}
        </div>
      </div>

      <AudioBar
        playbackState={playbackState}
        currentPage={currentPageIndex + 1}
        totalPages={pages.length}
        progressPercent={progressPercent}
        onPlay={() =>
          speakPages(pages, {
            startPage: resumePosition?.page ?? currentPage,
            startCharOffset: resumePosition?.charOffset ?? 0,
          })
        }
        onPause={pauseSpeech}
        onResume={() => resumeSpeech(pages)}
        onStop={() => stopSpeech()}
        onPrevPage={handlePrevPage}
        onNextPage={handleNextPage}
        speechRate={speechRate}
        onSpeedChange={(rate) => {
          setSpeechRate(rate);
          updateRateLive(rate, pages);
        }}
      />
    </div>
  );
}
