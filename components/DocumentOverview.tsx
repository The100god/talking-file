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
import { DocumentStats, LibraryDocument } from "@/types";

interface DocumentOverviewProps {
  doc: LibraryDocument;
  onStartReading: () => void;
  onBackToLibrary: () => void;
}

export default function DocumentOverview({
  doc,
  onStartReading,
  onBackToLibrary,
}: DocumentOverviewProps) {
  const stats: DocumentStats = doc.stats || {
    pageCount: doc.pages.length,
    wordCount: 0,
    estimatedDurationMinutes: 1,
    detectedLanguage: "English",
  };

  const getFileTypeBadge = (type: string) => {
    if (type.includes("pdf")) return { label: "PDF", color: "bg-red-950/80 text-red-400 border-red-800" };
    if (type.includes("word") || type.includes("docx")) return { label: "DOCX", color: "bg-blue-950/80 text-blue-400 border-blue-800" };
    return { label: "IMAGE", color: "bg-purple-950/80 text-purple-400 border-purple-800" };
  };

  const badge = getFileTypeBadge(doc.type);

  return (
    <div className="w-full max-w-3xl mx-auto my-6 p-6 sm:p-8 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-2xl backdrop-blur-xl text-white">
      {/* Top Header */}
      <div className="flex items-center justify-between gap-4 mb-6 border-b border-slate-800 pb-4">
        <button
          onClick={onBackToLibrary}
          className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors cursor-pointer bg-slate-800/60 hover:bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700"
        >
          <span>←</span> Back to Library
        </button>

        <span className={`text-xs font-bold border px-2.5 py-1 rounded-full ${badge.color}`}>
          {badge.label}
        </span>
      </div>

      {/* Main Info */}
      <div className="text-center space-y-3 mb-8">
        <div className="inline-flex p-4 rounded-2xl bg-slate-800/80 text-4xl shadow-inner border border-slate-700/50 mb-2">
          📖
        </div>
        <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white line-clamp-2">
          {doc.name}
        </h2>
        <p className="text-xs text-emerald-400 font-medium">
          🔒 Document stored locally on your device
        </p>
      </div>

      {/* Grid Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-8">
        <div className="p-4 rounded-2xl bg-slate-800/50 border border-slate-700/60 text-center space-y-1">
          <span className="block text-2xl font-black text-amber-400">{stats.pageCount}</span>
          <span className="block text-[11px] text-slate-400 uppercase tracking-wider font-semibold">
            Pages
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-slate-800/50 border border-slate-700/60 text-center space-y-1">
          <span className="block text-2xl font-black text-orange-400">
            {stats.wordCount.toLocaleString()}
          </span>
          <span className="block text-[11px] text-slate-400 uppercase tracking-wider font-semibold">
            Total Words
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-slate-800/50 border border-slate-700/60 text-center space-y-1">
          <span className="block text-2xl font-black text-teal-400">
            ~{stats.estimatedDurationMinutes} min
          </span>
          <span className="block text-[11px] text-slate-400 uppercase tracking-wider font-semibold">
            Est. Audio Time
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-slate-800/50 border border-slate-700/60 text-center space-y-1">
          <span className="block text-2xl font-black text-purple-400">
            {stats.detectedLanguage}
          </span>
          <span className="block text-[11px] text-slate-400 uppercase tracking-wider font-semibold">
            Language
          </span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
        <button
          onClick={onStartReading}
          className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-gradient-to-r from-orange-500 via-amber-500 to-yellow-500 hover:from-orange-400 hover:to-yellow-400 text-slate-950 font-black text-base shadow-xl shadow-amber-500/20 hover:scale-[1.02] active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-2"
        >
          <span>▶</span>
          <span>Start Reading & Listening</span>
        </button>
      </div>
    </div>
  );
}
