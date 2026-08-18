"use client";

import { useAtom } from "jotai";
import {
  activeDocumentAtom,
  activeTabAtom,
  currentPageAtom,
  fileNameAtom,
  pagesAtom,
  startPageAtom,
} from "@/store/readerAtoms";
import { LibraryDocument } from "@/types";

interface SmartResumeCardProps {
  recentDoc: LibraryDocument;
  onContinue: (doc: LibraryDocument) => void;
}

export default function SmartResumeCard({ recentDoc, onContinue }: SmartResumeCardProps) {
  const lastPage = recentDoc.lastReadPage || 1;
  const totalPages = recentDoc.pages?.length || recentDoc.stats?.pageCount || 1;
  const progressPercent = recentDoc.progressPercentage || Math.round((lastPage / totalPages) * 100);

  return (
    <div className="relative overflow-hidden w-full rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-amber-950/40 border border-slate-700/60 p-6 shadow-xl shadow-black/40 hover:border-amber-500/40 transition-all duration-300">
      {/* Decorative background glow */}
      <div className="absolute -right-12 -top-12 w-48 h-48 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="space-y-2 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-400 bg-amber-950/60 border border-amber-800/60 px-2.5 py-0.5 rounded-full">
              👋 Welcome Back
            </span>
            <span className="text-xs text-slate-400 font-medium">
              Continue where you stopped
            </span>
          </div>

          <h3 className="text-xl sm:text-2xl font-extrabold text-white truncate max-w-lg">
            {recentDoc.name}
          </h3>

          <div className="flex items-center gap-4 text-xs text-slate-400 pt-1">
            <span>Page {lastPage} of {totalPages}</span>
            <span>•</span>
            <span>~{recentDoc.stats?.estimatedDurationMinutes || 1} min total</span>
            <span>•</span>
            <span className="capitalize">{recentDoc.stats?.detectedLanguage || "English"}</span>
          </div>

          {/* Progress Bar */}
          <div className="w-full max-w-md bg-slate-800 rounded-full h-2 mt-3 overflow-hidden border border-slate-700">
            <div
              className="bg-gradient-to-r from-amber-500 to-orange-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, Math.max(5, progressPercent))}%` }}
            />
          </div>
        </div>

        {/* Action Button & Percentage */}
        <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-center w-full sm:w-auto gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800">
          <div className="text-right">
            <span className="text-2xl font-black text-amber-400">
              {progressPercent}%
            </span>
            <span className="block text-[10px] text-slate-400 uppercase tracking-wide">
              Completed
            </span>
          </div>

          <button
            onClick={() => onContinue(recentDoc)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white font-bold text-sm shadow-lg shadow-orange-500/25 transition-all duration-200 cursor-pointer active:scale-95"
          >
            <span>▶</span>
            <span>Continue Reading</span>
          </button>
        </div>
      </div>
    </div>
  );
}
