"use client";

import { ReaderPreferences } from "@/types";

const PREFS_KEY = "talking_file_preferences";

export const DEFAULT_PREFERENCES: ReaderPreferences = {
  speechRate: 1,
  speechLang: "auto",
  voiceURI: "",
  theme: "dark",
  fontSize: 18,
  autoScroll: true,
};

export function loadPreferences(): ReaderPreferences {
  if (typeof window === "undefined") return DEFAULT_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<ReaderPreferences>;
    return {
      speechRate: typeof parsed.speechRate === "number" ? parsed.speechRate : DEFAULT_PREFERENCES.speechRate,
      speechLang:
        parsed.speechLang === "en" || parsed.speechLang === "hi" || parsed.speechLang === "auto"
          ? parsed.speechLang
          : DEFAULT_PREFERENCES.speechLang,
      voiceURI: typeof parsed.voiceURI === "string" ? parsed.voiceURI : DEFAULT_PREFERENCES.voiceURI,
      theme:
        parsed.theme === "light" || parsed.theme === "sepia" || parsed.theme === "dark"
          ? parsed.theme
          : DEFAULT_PREFERENCES.theme,
      fontSize:
        typeof parsed.fontSize === "number" && parsed.fontSize >= 14 && parsed.fontSize <= 28
          ? parsed.fontSize
          : DEFAULT_PREFERENCES.fontSize,
      autoScroll: typeof parsed.autoScroll === "boolean" ? parsed.autoScroll : DEFAULT_PREFERENCES.autoScroll,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: ReaderPreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}
