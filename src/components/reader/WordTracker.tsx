"use client";

import { useMemo } from "react";
import { useAtom } from "jotai";
import { ParsedPage } from "@/types";
import { currentPageAtom, speechRateAtom } from "@/store/readerAtoms";

interface WordTrackerProps {
  pages: ParsedPage[];
}

function formatDuration(minutes: number): string {
  if (minutes < 1) return "< 1 min";
  const rounded = Math.ceil(minutes);
  if (rounded < 60) return `${rounded} min`;
  const hrs = Math.floor(rounded / 60);
  const mins = rounded % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

export default function WordTracker({ pages }: WordTrackerProps) {
  const [speechRate] = useAtom(speechRateAtom);
  const [currentPage] = useAtom(currentPageAtom);

  const totalWords = useMemo(() => {
    let count = 0;
    for (const p of pages) {
      const trimmed = p.text.trim();
      if (!trimmed) continue;
      count += trimmed.split(/\s+/).length;
    }
    return count;
  }, [pages]);

  // Average natural TTS speed ~155 words per minute at 1.0x
  const estimatedMinutes = totalWords / (155 * Math.max(0.5, speechRate));

  const pageIndex = Math.max(
    0,
    pages.findIndex((p) => p.page === currentPage)
  );
  const progressPct =
    pages.length > 0 ? Math.round(((pageIndex + 1) / pages.length) * 100) : 0;

  return (
    <div
      className="flex flex-wrap justify-between items-center gap-3 px-4 py-2.5 bg-slate-900/50 border border-white/15 rounded-xl text-xs sm:text-sm text-white"
      aria-label="Document statistics"
    >
      <div className="flex items-center gap-4">
        <span className="font-medium">
          {totalWords.toLocaleString()} words
        </span>
        <span className="text-white/75">
          ~{formatDuration(estimatedMinutes)} listen
        </span>
      </div>
      <div className="flex items-center gap-2 text-white/85">
        <span className="tabular-nums">Progress: {progressPct}%</span>
      </div>
    </div>
  );
}
