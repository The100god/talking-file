"use client";

import { ParsedTextProps } from "@/types";
import {
  loadProgress,
  pauseSpeech,
  resumeSpeech,
  setSpeechRate,
  speakPages,
  stopSpeech,
} from "@/utils/speakText";
import { useEffect, useRef, useState } from "react";
import AudioBar from "./AudioBar";
import { useAtom } from "jotai";
import { currentPageAtom, highlightedWordAtom } from "@/store/readerAtoms";

function getSentenceRange(text: string, start: number, end: number) {
  let sentenceStart = 0;
  for (let i = start - 1; i >= 0; i--) {
    if (/[.!?\n]/.test(text[i])) {
      sentenceStart = i + 1;
      break;
    }
  }

  let sentenceEnd = text.length;
  for (let i = end; i < text.length; i++) {
    if (/[.!?\n]/.test(text[i])) {
      sentenceEnd = i + 1;
      break;
    }
  }

  return { sentenceStart, sentenceEnd };
}

export default function ParsedText({ pages }: ParsedTextProps) {
  const [speechRate, setLocalSpeechRate] = useState(1);
  const [highlight] = useAtom(highlightedWordAtom);
  const [, setCurrentPage] = useAtom(currentPageAtom);
  const pageRefs = useRef<Record<number, HTMLDivElement | null>>({});

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const page = Number(entry.target.getAttribute("data-page"));
            setCurrentPage(page);
          }
        });
      },
      {
        root: null,
        threshold: 0.3,
      }
    );

    Object.values(pageRefs.current).forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => {
      observer.disconnect();
    };
  }, [pages, setCurrentPage]);

  // Smooth auto-scroll to the currently active word/mark
  useEffect(() => {
    if (!highlight) return;

    const el = document.querySelector("mark");
    el?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [highlight]);

  useEffect(() => {
    loadProgress();
  }, []);

  return (
    <div className="flex flex-col mt-4 w-full overflow-x-hidden">
      <div className="px-6 py-8 space-y-10 leading-relaxed text-lg bg-slate-950/80 rounded-xl border border-slate-800/80 shadow-2xl mt-4 mb-24">
        {pages.map((p) => {
          const isHighlightedPage = highlight && highlight.page === p.page;
          let beforeSentence = p.text;
          let beforeWord = "";
          let activeWord = "";
          let afterWord = "";
          let afterSentence = "";
          let hasHighlight = false;

          if (isHighlightedPage && highlight.start < p.text.length) {
            hasHighlight = true;
            const { sentenceStart, sentenceEnd } = getSentenceRange(
              p.text,
              highlight.start,
              highlight.end
            );

            beforeSentence = p.text.slice(0, sentenceStart);
            beforeWord = p.text.slice(sentenceStart, highlight.start);
            activeWord = p.text.slice(highlight.start, highlight.end);
            afterWord = p.text.slice(highlight.end, sentenceEnd);
            afterSentence = p.text.slice(sentenceEnd);
          }

          return (
            <div
              key={p.page}
              ref={(el) => {
                pageRefs.current[p.page] = el;
              }}
              data-page={p.page}
              className={`scroll-mt-20 p-5 rounded-xl transition-all duration-300 ${
                isHighlightedPage
                  ? "bg-slate-900/60 ring-1 ring-amber-500/30 shadow-lg"
                  : "bg-transparent"
              }`}
            >
              <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-800/60">
                <span className="text-xs font-semibold uppercase tracking-wider text-amber-400/90 bg-amber-400/10 px-2.5 py-1 rounded-full">
                  Page {p.page}
                </span>
                <span className="text-[11px] text-slate-500">
                  {p.text.split(/\s+/).filter(Boolean).length} words
                </span>
              </div>

              <p className="whitespace-pre-line leading-relaxed text-slate-200 text-base md:text-lg">
                {hasHighlight ? (
                  <>
                    {beforeSentence}
                    <span className="bg-indigo-950/70 border-l-2 border-amber-400 text-slate-100 rounded px-1.5 py-1 inline shadow-sm transition-all duration-150">
                      {beforeWord}
                      <mark className="bg-amber-400 text-slate-950 font-bold px-1.5 py-0.5 rounded-md shadow-md ring-2 ring-amber-300/80 mx-0.5 inline-block">
                        {activeWord}
                      </mark>
                      {afterWord}
                    </span>
                    {afterSentence}
                  </>
                ) : (
                  p.text
                )}
              </p>
            </div>
          );
        })}
      </div>

      <AudioBar
        onPlay={() => speakPages(pages)}
        onPause={pauseSpeech}
        onResume={() => resumeSpeech(pages)}
        onStop={stopSpeech}
        speechRate={speechRate}
        onSpeedChange={(rate) => {
          setLocalSpeechRate(rate);
          setSpeechRate(rate);
          stopSpeech();
          speakPages(pages);
        }}
      />
    </div>
  );
}
