"use client";

import { useEffect, useMemo, useState } from "react";
import { useAtom } from "jotai";
import { ReaderHeaderProps, ReaderTheme, SpeechLang } from "@/types";
import CustomSelect from "@/components/ui/CustomSelect";
import {
  getAvailableVoices,
  setSpeechLanguage,
  setSpeechVoiceURI,
} from "@/lib/speech/speakText";
import {
  autoScrollAtom,
  fontSizeAtom,
  pagesAtom,
  readerThemeAtom,
  searchQueryAtom,
  speechLangAtom,
  startPageAtom,
  voiceURIAtom,
} from "@/store/readerAtoms";

export default function ReaderHeader({
  title,
  currentPage,
  totalPages,
  onClearDocument,
}: ReaderHeaderProps) {
  const [pages] = useAtom(pagesAtom);
  const [startPage, setStartPage] = useAtom(startPageAtom);
  const [speechLang, setSpeechLangState] = useAtom(speechLangAtom);
  const [voiceURI, setVoiceURIState] = useAtom(voiceURIAtom);
  const [theme, setTheme] = useAtom(readerThemeAtom);
  const [fontSize, setFontSize] = useAtom(fontSizeAtom);
  const [autoScroll, setAutoScroll] = useAtom(autoScrollAtom);
  const [searchQuery, setSearchQuery] = useAtom(searchQueryAtom);

  const [pageInput, setPageInput] = useState(String(startPage));
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [showSettings, setShowSettings] = useState(false);

  // Keep page input in sync whenever startPage changes externally
  useEffect(() => {
    setPageInput(String(startPage));
  }, [startPage]);

  // Load available browser TTS voices (async in Chrome/Edge)
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    const load = () => setVoices(getAvailableVoices());
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", load);
  }, []);

  const filteredVoices = useMemo(
    () =>
      voices.filter((v) => {
        if (speechLang === "auto") {
          return (
            v.lang.toLowerCase().startsWith("en") ||
            v.lang.toLowerCase().startsWith("hi")
          );
        }
        return v.lang.toLowerCase().startsWith(speechLang);
      }),
    [voices, speechLang]
  );

  const languageOptions = useMemo(
    () => [
      { value: "auto", label: "Auto (EN/HI)", description: "Mixed language detection" },
      { value: "en", label: "English", description: "Force English voice" },
      { value: "hi", label: "Hindi", description: "Force Hindi voice" },
    ],
    []
  );

  const voiceOptions = useMemo(
    () => [
      { value: "", label: "Default (Auto)", description: "Best available voice" },
      ...filteredVoices.map((v) => ({
        value: v.voiceURI,
        label: v.name,
        description: v.lang,
      })),
    ],
    [filteredVoices]
  );

  const applyStartPage = (value: number) => {
    const maxPage = Math.max(1, pages.length);
    const clamped = Math.min(Math.max(1, Math.floor(value)), maxPage);
    setStartPage(clamped);
    setPageInput(String(clamped));
  };

  const handleLangChange = (lang: SpeechLang) => {
    setSpeechLangState(lang);
    setSpeechLanguage(lang);
    setVoiceURIState("");
    setSpeechVoiceURI("");
  };

  const handleVoiceChange = (uri: string) => {
    setVoiceURIState(uri);
    setSpeechVoiceURI(uri);
  };

  return (
    <div className="sticky top-2 z-20 bg-white/95 backdrop-blur-md border border-gray-200 shadow-lg rounded-2xl px-4 py-3 w-full space-y-3 text-slate-900">
      {/* Row 1: Title + actions */}
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base sm:text-lg text-slate-900 font-bold truncate">
          {title}
        </h2>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            className={`px-2.5 py-1 text-xs sm:text-sm font-medium rounded-lg border cursor-pointer transition ${
              showSettings
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-gray-100 text-slate-700 border-gray-300 hover:bg-gray-200"
            }`}
            aria-expanded={showSettings}
            aria-label="Toggle reader display settings"
          >
            ⚙ Display
          </button>
          <button
            type="button"
            onClick={onClearDocument}
            className="px-2.5 py-1 text-xs sm:text-sm font-medium rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 cursor-pointer transition"
            aria-label="Close document and open another"
          >
            New File
          </button>
        </div>
      </div>

      {/* Row 2: Speech + Navigation + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
        <div className="flex flex-wrap items-center gap-3">
          {/* Language */}
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-slate-600">Lang:</span>
            <CustomSelect
              value={speechLang}
              options={languageOptions}
              onChange={(val) => handleLangChange(val as SpeechLang)}
              ariaLabel="Speech language"
              className="w-36"
              menuClassName="w-56"
            />
          </div>

          {/* Start page */}
          <div className="flex items-center gap-1">
            <span className="font-medium text-slate-600 mr-1">Start:</span>
            <button
              type="button"
              onClick={() => applyStartPage(startPage - 1)}
              disabled={startPage <= 1}
              className="w-7 h-7 rounded-lg border border-gray-300 bg-gray-50 hover:bg-gray-200 disabled:opacity-40 cursor-pointer"
              aria-label="Decrease start page"
            >
              -
            </button>
            <input
              type="number"
              min={1}
              max={Math.max(1, pages.length)}
              value={pageInput}
              onChange={(e) => {
                setPageInput(e.target.value);
                const parsed = Number(e.target.value);
                if (e.target.value !== "" && !Number.isNaN(parsed)) {
                  const maxPage = Math.max(1, pages.length);
                  setStartPage(Math.min(Math.max(1, Math.floor(parsed)), maxPage));
                }
              }}
              onBlur={() => {
                const parsed = Number(pageInput);
                if (!pageInput || Number.isNaN(parsed)) {
                  setPageInput(String(startPage));
                } else {
                  applyStartPage(parsed);
                }
              }}
              className="px-2 py-1 border border-gray-300 rounded-lg w-14 text-center tabular-nums"
              aria-label="Start page number"
            />
            <button
              type="button"
              onClick={() => applyStartPage(startPage + 1)}
              disabled={startPage >= pages.length}
              className="w-7 h-7 rounded-lg border border-gray-300 bg-gray-50 hover:bg-gray-200 disabled:opacity-40 cursor-pointer"
              aria-label="Increase start page"
            >
              +
            </button>
          </div>
        </div>

        {/* Search + Page Indicator */}
        <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
          <div className="relative flex-1 sm:w-44">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search text…"
              className="w-full px-2.5 py-1 text-xs sm:text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-400"
              aria-label="Search inside document"
            />
          </div>
          <span className="text-xs sm:text-sm text-slate-600 font-medium tabular-nums shrink-0">
            Page {currentPage} of {totalPages}
          </span>
        </div>
      </div>

      {/* Collapsible Display & Voice Settings */}
      {showSettings && (
        <div className="pt-3 border-t border-gray-200 flex flex-wrap items-center gap-4 text-xs sm:text-sm">
          {/* Voice Picker */}
          {filteredVoices.length > 0 && (
            <div className="flex items-center gap-2 max-w-full">
              <span className="font-medium text-slate-600 shrink-0">Voice:</span>
              <CustomSelect
                value={voiceURI}
                options={voiceOptions}
                onChange={handleVoiceChange}
                ariaLabel="Speech voice"
                searchable={filteredVoices.length > 5}
                className="w-48 sm:w-56"
                menuClassName="w-64 sm:w-72"
              />
            </div>
          )}

          {/* Theme */}
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-slate-600">Theme:</span>
            {(["light", "sepia", "dark"] as ReaderTheme[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTheme(t)}
                className={`px-2.5 py-1 rounded-lg border capitalize cursor-pointer transition ${
                  theme === t
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-700 border-gray-300 hover:bg-gray-100"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {/* Font Size */}
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-slate-600">Size:</span>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.max(14, s - 2))}
              className="px-2 py-1 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 cursor-pointer"
              aria-label="Decrease font size"
            >
              A-
            </button>
            <span className="tabular-nums w-9 text-center">{fontSize}px</span>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.min(28, s + 2))}
              className="px-2 py-1 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 cursor-pointer"
              aria-label="Increase font size"
            >
              A+
            </button>
          </div>

          {/* Auto-scroll */}
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(e) => setAutoScroll(e.target.checked)}
              className="rounded border-gray-300"
            />
            <span className="font-medium text-slate-600">Auto-scroll</span>
          </label>
        </div>
      )}
    </div>
  );
}
