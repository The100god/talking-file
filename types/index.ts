export interface ParsedPage {
  page: number;
  text: string;
}

export interface FileUploadProps {
  onFileSelect: (file: File) => void;
}

export interface ParsedTextProps {
  pages: ParsedPage[];
}

export type Language = "en" | "hi";
export type SpeechLang = "auto" | "en" | "hi";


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
}

export interface AudioBarProps {
  onPlay: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  speechRate: number;
  onSpeedChange: (rate: number) => void;
}

export type ActiveTab = "home" | "library" | "reader" | "overview";

export interface DocumentStats {
  pageCount: number;
  wordCount: number;
  estimatedDurationMinutes: number;
  detectedLanguage: string;
}

export interface LibraryDocument {
  id: string;
  name: string;
  type: string; // 'pdf' | 'docx' | 'image' | string
  size: number;
  createdAt: number;
  updatedAt: number;
  pages: ParsedPage[];
  stats: DocumentStats;
  lastReadPage: number;
  lastWordIndex: number;
  progressPercentage: number;
}

