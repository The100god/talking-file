export interface OcrWordInfo {
  text: string;
  confidence: number;
}

export type OcrLanguage = "eng" | "hin" | "eng+hin";
export type OcrMode = "auto" | "block" | "sparse";

export interface OcrCropRect {
  /** Normalized coordinates (0 to 1) relative to rotated image */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface OcrSettings {
  language: OcrLanguage;
  mode: OcrMode;
  /** 0 = soft/natural, 50 = balanced auto, 100 = crisp high-contrast B&W */
  contrast: number;
  /** Rotation in degrees (0, 90, 180, 270) */
  rotation: number;
  crop: OcrCropRect | null;
}

export interface ParsedPage {
  page: number;
  text: string;
  ocrWords?: OcrWordInfo[];
}

export type Language = "en" | "hi";
export type SpeechLang = "auto" | "en" | "hi";
export type PlaybackState = "idle" | "playing" | "paused";
export type ReaderTheme = "light" | "sepia" | "dark";

export interface ParseProgress {
  status: string;
  progress?: number; // 0 to 100
}

export interface ResumePosition {
  page: number;
  charOffset: number;
}

export interface StoredDocument {
  id: string;
  name: string;
  type: "pdf" | "docx" | "image" | "txt" | "md" | "paste";
  pages: ParsedPage[];
  wordCount: number;
  lastOpenedAt: number;
  resumePosition?: ResumePosition | null;
}

export interface ReaderPreferences {
  speechRate: number;
  speechLang: SpeechLang;
  voiceURI: string;
  theme: ReaderTheme;
  fontSize: number;
  autoScroll: boolean;
}

export interface ToastMessage {
  id: number;
  text: string;
  type: "info" | "success" | "error";
}

export interface FileUploadProps {
  onFileSelect: (file: File) => void;
  onPasteText: (title: string, text: string) => void;
  onError: (message: string) => void;
}

export interface ParsedTextProps {
  pages: ParsedPage[];
  sourceImageUrl?: string | null;
  onUpdatePageText?: (pageNumber: number, newText: string) => void;
}

export type Chunk = {
  text: string;
  lang: "hi" | "en";
  page: number;
  startOffset: number;
};

export interface ReaderHeaderProps {
  title?: string;
  currentPage: number;
  totalPages: number;
  onClearDocument: () => void;
}

export interface AudioBarProps {
  playbackState: PlaybackState;
  currentPage: number;
  totalPages: number;
  progressPercent: number;
  onPlay: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onPrevPage: () => void;
  onNextPage: () => void;
  speechRate: number;
  onSpeedChange: (rate: number) => void;
}
