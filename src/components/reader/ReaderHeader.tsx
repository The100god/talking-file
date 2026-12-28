"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAtom } from "jotai";
import { ReaderHeaderProps, ReaderTheme, SpeechLang } from "@/types";
import CustomSelect from "@/components/ui/CustomSelect";
import Accordion from "@/components/ui/Accordion";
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuRendered, setMenuRendered] = useState(false);
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);
  const menuTimerRef = useRef<number | null>(null);

  const openMenu = useCallback(() => {
    if (menuTimerRef.current !== null) {
      window.clearTimeout(menuTimerRef.current);
      menuTimerRef.current = null;
    }
    setMenuRendered(true);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setMenuOpen(true);
      });
    });
  }, []);

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
    if (menuTimerRef.current !== null) {
      window.clearTimeout(menuTimerRef.current);
    }
    menuTimerRef.current = window.setTimeout(() => {
      setMenuRendered(false);
      menuTimerRef.current = null;
    }, 300);
  }, []);

  useEffect(() => {
    return () => {
      if (menuTimerRef.current !== null) window.clearTimeout(menuTimerRef.current);
    };
  }, []);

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

  // Escape closes mobile menu popup or confirm exit modal
  useEffect(() => {
    if (!menuRendered && !confirmExitOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (confirmExitOpen) setConfirmExitOpen(false);
        else closeMenu();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuRendered, confirmExitOpen, closeMenu]);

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

  const renderDisplaySettings = (inPopup = false) => (
    <div
      className={`flex flex-wrap items-center gap-4 text-xs sm:text-sm ${
        inPopup ? "flex-col items-stretch gap-3" : "pt-3 border-t border-gray-200"
      }`}
    >
      {/* Voice Picker */}
      {filteredVoices.length > 0 && (
        <div className={inPopup ? "space-y-1" : "flex items-center gap-2 max-w-full"}>
          <span className="font-medium text-slate-600 shrink-0 text-xs sm:text-sm">
            Voice
          </span>
          <CustomSelect
            value={voiceURI}
            options={voiceOptions}
            onChange={handleVoiceChange}
            ariaLabel="Speech voice"
            searchable={filteredVoices.length > 5}
            className={inPopup ? "w-full" : "w-48 sm:w-56"}
            menuClassName={inPopup ? "w-full" : "w-64 sm:w-72"}
          />
        </div>
      )}

      {/* Theme */}
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium text-slate-600">Theme</span>
        <div className="flex items-center gap-1.5">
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
      </div>

      {/* Font Size */}
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium text-slate-600">Size</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFontSize((s) => Math.max(14, s - 2))}
            className="px-2.5 py-1 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 cursor-pointer"
            aria-label="Decrease font size"
          >
            A-
          </button>
          <span className="tabular-nums w-10 text-center">{fontSize}px</span>
          <button
            type="button"
            onClick={() => setFontSize((s) => Math.min(28, s + 2))}
            className="px-2.5 py-1 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 cursor-pointer"
            aria-label="Increase font size"
          >
            A+
          </button>
        </div>
      </div>

      {/* Auto-scroll */}
      <label className="flex items-center justify-between gap-2 cursor-pointer select-none">
        <span className="font-medium text-slate-600">Auto-scroll</span>
        <input
          type="checkbox"
          checked={autoScroll}
          onChange={(e) => setAutoScroll(e.target.checked)}
          className="w-4 h-4 rounded accent-sky-600 cursor-pointer"
        />
      </label>
    </div>
  );

  return (
    <>
      <div className="sticky top-2 z-20 bg-white/95 backdrop-blur-md border border-gray-200 shadow-lg rounded-2xl px-3 sm:px-4 py-2.5 sm:py-3 w-full text-slate-900">
        {/* Compact collapsed row (mobile default, and top row on desktop) */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setConfirmExitOpen(true)}
            aria-label="Back to home"
            title="Back to home"
            className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-xl border border-gray-300 bg-gray-50 hover:bg-gray-200 text-slate-800 flex items-center justify-center cursor-pointer transition"
          >
            <svg
              className="w-4 h-4 sm:w-5 sm:h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </button>

          <h2 className="text-sm sm:text-lg text-slate-900 font-bold truncate flex-1 min-w-0">
            {title}
          </h2>

          {/* Mobile compact badge + hamburger button */}
          <div className="flex md:hidden items-center gap-2 shrink-0">
            <span className="text-xs text-slate-600 font-medium tabular-nums bg-gray-100 px-2 py-1 rounded-lg">
              {currentPage}/{totalPages}
            </span>
            <button
              type="button"
              onClick={openMenu}
              aria-label="Open reader menu"
              aria-expanded={menuOpen}
              className="w-9 h-9 rounded-xl border border-gray-300 bg-white hover:bg-gray-100 text-slate-800 flex items-center justify-center cursor-pointer"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            </button>
          </div>

          {/* Desktop action buttons */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              className={`px-2.5 py-1.5 text-sm font-medium rounded-xl border cursor-pointer transition flex items-center gap-1.5 ${
                showSettings
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-gray-100 text-slate-700 border-gray-300 hover:bg-gray-200"
              }`}
              aria-expanded={showSettings}
              aria-label="Toggle reader display settings"
            >
              <span aria-hidden="true">⚙</span>
              <span>Display</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmExitOpen(true)}
              className="px-2.5 py-1.5 text-sm font-medium rounded-xl border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 cursor-pointer transition flex items-center gap-1.5"
              aria-label="Close document and open another"
            >
              <span aria-hidden="true">＋</span>
              <span>New File</span>
            </button>
          </div>
        </div>

        {/* Desktop expanded controls row */}
        <div className="hidden md:flex items-center justify-between gap-3 pt-3 mt-3 border-t border-gray-200 text-sm">
          <div className="flex items-center gap-4">
            {/* Language */}
            <div className="flex items-center gap-2">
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

          <div className="flex items-center gap-3 shrink-0">
            <div className="relative w-48 lg:w-56">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search text…"
                className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-xl bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-400"
                aria-label="Search inside document"
              />
            </div>
            <span className="text-sm text-slate-600 font-medium tabular-nums shrink-0">
              Page {currentPage} of {totalPages}
            </span>
          </div>
        </div>

        {/* Desktop collapsible display settings */}
        {showSettings && (
          <div className="hidden md:block mt-3">{renderDisplaySettings(false)}</div>
        )}
      </div>

      {/* Mobile Hamburger Menu Modal with smooth fade/slide animation */}
      {menuRendered && (
        <div
          className="fixed inset-0 z-50 md:hidden flex items-start justify-end p-3 pt-16"
          role="dialog"
          aria-modal="true"
          aria-label="Reader menu"
        >
          <div
            className={`absolute inset-0 bg-black/50 backdrop-blur-[1px] transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              menuOpen ? "opacity-100" : "opacity-0"
            }`}
            onClick={closeMenu}
          />
          <div
            className={`relative w-full max-w-xs bg-white text-slate-900 rounded-2xl border border-gray-200 shadow-2xl p-4 space-y-4 max-h-[82dvh] overflow-y-auto transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] origin-top-right ${
              menuOpen
                ? "opacity-100 translate-y-0 scale-100"
                : "opacity-0 -translate-y-2 scale-95"
            }`}
          >
            <div className="flex items-center justify-between border-b border-gray-200 pb-2.5">
              <h3 className="text-sm font-bold text-slate-900 truncate pr-2">
                {title || "Reader Menu"}
              </h3>
              <button
                type="button"
                onClick={closeMenu}
                className="w-8 h-8 rounded-full border border-gray-300 hover:bg-gray-100 text-slate-600 flex items-center justify-center cursor-pointer shrink-0"
                aria-label="Close reader menu"
              >
                ✕
              </button>
            </div>

            {/* Language */}
            <div className="space-y-1">
              <span className="text-xs font-semibold text-slate-600">
                🌐 Language
              </span>
              <CustomSelect
                value={speechLang}
                options={languageOptions}
                onChange={(val) => handleLangChange(val as SpeechLang)}
                ariaLabel="Speech language"
                className="w-full"
              />
            </div>

            {/* Start page */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600">
                📄 Start page
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => applyStartPage(startPage - 1)}
                  disabled={startPage <= 1}
                  className="w-8 h-8 rounded-lg border border-gray-300 bg-gray-50 hover:bg-gray-200 disabled:opacity-40 cursor-pointer"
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
                  className="px-2 py-1 border border-gray-300 rounded-lg w-14 text-center text-sm tabular-nums"
                  aria-label="Start page number"
                />
                <button
                  type="button"
                  onClick={() => applyStartPage(startPage + 1)}
                  disabled={startPage >= pages.length}
                  className="w-8 h-8 rounded-lg border border-gray-300 bg-gray-50 hover:bg-gray-200 disabled:opacity-40 cursor-pointer"
                  aria-label="Increase start page"
                >
                  +
                </button>
              </div>
            </div>

            {/* Display Settings inside water-smooth Accordion */}
            <Accordion
              title="⚙ Display"
              summary={`${theme.charAt(0).toUpperCase() + theme.slice(1)} · ${fontSize}px · ${
                autoScroll ? "Auto-scroll on" : "Auto-scroll off"
              }`}
            >
              {renderDisplaySettings(true)}
            </Accordion>

            {/* New File action */}
            <button
              type="button"
              onClick={() => {
                closeMenu();
                setConfirmExitOpen(true);
              }}
              className="w-full py-2.5 rounded-xl border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 text-sm font-semibold cursor-pointer transition"
            >
              ＋ New File
            </button>
          </div>
        </div>
      )}

      {/* Back / Home Confirmation Modal */}
      {confirmExitOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm leaving document"
        >
          <div
            className="absolute inset-0 bg-black/55 backdrop-blur-[1px]"
            onClick={() => setConfirmExitOpen(false)}
          />
          <div className="relative w-full max-w-sm bg-white text-slate-900 rounded-2xl border border-gray-200 shadow-2xl p-5 space-y-4">
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-slate-900">
                Go back to Home?
              </h3>
              <p className="text-sm text-slate-600">
                Playback will stop and{" "}
                <span className="font-semibold text-slate-800">{title || "this document"}</span>{" "}
                will stay saved in your Recent Documents.
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmExitOpen(false)}
                className="px-4 py-2 rounded-xl border border-gray-300 bg-white hover:bg-gray-100 text-slate-700 text-sm font-medium cursor-pointer transition"
              >
                Stay Here
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmExitOpen(false);
                  onClearDocument();
                }}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold shadow cursor-pointer transition"
              >
                Go Home
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
