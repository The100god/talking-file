"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useAtom } from "jotai";
import FileUpload from "@/components/upload/FileUpload";
import RecentDocuments from "@/components/upload/RecentDocuments";
import { parseDocx } from "@/lib/parsers/parseDocx";
import { parsePlainText, parseTextFile } from "@/lib/parsers/parseText";
import {
  countWords,
  deleteDocument,
  listDocuments,
  saveDocument,
  updateDocumentPages,
  updateDocumentResume,
} from "@/lib/storage/documentsDb";
import { loadPreferences, savePreferences } from "@/lib/storage/preferences";
import {
  setOnPositionChange,
  setSpeechLanguage,
  setSpeechRate as applySpeechRate,
  setSpeechVoiceURI,
  speakPages,
  stopSpeech,
} from "@/lib/speech/speakText";
import {
  autoScrollAtom,
  currentDocIdAtom,
  currentPageAtom,
  fileNameAtom,
  fontSizeAtom,
  loadingAtom,
  pagesAtom,
  parseProgressAtom,
  readerThemeAtom,
  recentDocsAtom,
  resumePositionAtom,
  searchQueryAtom,
  speechLangAtom,
  speechRateAtom,
  startPageAtom,
  toastAtom,
  visiblePagesAtom,
  voiceURIAtom,
} from "@/store/readerAtoms";
import { OcrSettings, ParsedPage, ResumePosition, StoredDocument } from "@/types";

const ParsedText = dynamic(() => import("@/components/reader/ParsedText"), {
  ssr: false,
});
const ReaderHeader = dynamic(() => import("@/components/reader/ReaderHeader"), {
  ssr: false,
});
const WordTracker = dynamic(() => import("@/components/reader/WordTracker"), {
  ssr: false,
});
const LoaderModal = dynamic(() => import("@/components/ui/LoaderModal"), {
  ssr: false,
});
const FloatingSearch = dynamic(() => import("@/components/reader/FloatingSearch"), {
  ssr: false,
});
const ImageOcrModal = dynamic(() => import("@/components/upload/ImageOcrModal"), {
  ssr: false,
});

function detectDocType(file: File): StoredDocument["type"] {
  const lower = file.name.toLowerCase();
  if (file.type === "application/pdf" || lower.endsWith(".pdf")) return "pdf";
  if (lower.endsWith(".docx") || file.type.includes("wordprocessingml")) return "docx";
  if (file.type.startsWith("image/")) return "image";
  if (lower.endsWith(".md")) return "md";
  return "txt";
}

export default function Home() {
  const [docId, setDocId] = useAtom(currentDocIdAtom);
  const [pages, setPages] = useAtom(pagesAtom);
  const [, setStartPage] = useAtom(startPageAtom);
  const [fileName, setFileName] = useAtom(fileNameAtom);
  const [visiblePages] = useAtom(visiblePagesAtom);
  const [currentPage, setCurrentPage] = useAtom(currentPageAtom);
  const [loading, setLoading] = useAtom(loadingAtom);
  const [parseProgress, setParseProgress] = useAtom(parseProgressAtom);
  const [recentDocs, setRecentDocs] = useAtom(recentDocsAtom);
  const [, setResumePosition] = useAtom(resumePositionAtom);
  const [, setSearchQuery] = useAtom(searchQueryAtom);
  const [, setToast] = useAtom(toastAtom);

  const [speechRate, setSpeechRate] = useAtom(speechRateAtom);
  const [speechLang, setSpeechLang] = useAtom(speechLangAtom);
  const [voiceURI, setVoiceURI] = useAtom(voiceURIAtom);
  const [theme, setTheme] = useAtom(readerThemeAtom);
  const [fontSize, setFontSize] = useAtom(fontSizeAtom);
  const [autoScroll, setAutoScroll] = useAtom(autoScrollAtom);

  const [resumeBanner, setResumeBanner] = useState<ResumePosition | null>(null);
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null);
  const [sourceImageUrl, setSourceImageUrl] = useState<string | null>(null);

  // Clean up object URL when replaced or unmounted
  useEffect(() => {
    return () => {
      if (sourceImageUrl) URL.revokeObjectURL(sourceImageUrl);
    };
  }, [sourceImageUrl]);

  const showToast = useCallback(
    (text: string, type: "info" | "success" | "error" = "info") => {
      setToast({ id: Date.now(), text, type });
    },
    [setToast]
  );

  // Hydrate preferences and recent documents on mount
  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }

    const prefs = loadPreferences();
    setSpeechRate(prefs.speechRate);
    setSpeechLang(prefs.speechLang);
    setVoiceURI(prefs.voiceURI);
    setTheme(prefs.theme);
    setFontSize(prefs.fontSize);
    setAutoScroll(prefs.autoScroll);
    applySpeechRate(prefs.speechRate);
    setSpeechLanguage(prefs.speechLang);
    setSpeechVoiceURI(prefs.voiceURI);
    setPrefsLoaded(true);

    listDocuments().then((docs) => {
      setRecentDocs(docs);
    });
  }, [
    setAutoScroll,
    setFontSize,
    setRecentDocs,
    setSpeechLang,
    setSpeechRate,
    setTheme,
    setVoiceURI,
  ]);

  // Persist preference changes
  useEffect(() => {
    if (!prefsLoaded) return;
    savePreferences({
      speechRate,
      speechLang,
      voiceURI,
      theme,
      fontSize,
      autoScroll,
    });
  }, [prefsLoaded, speechRate, speechLang, voiceURI, theme, fontSize, autoScroll]);

  // Persist reading position into IndexedDB as user listens
  useEffect(() => {
    if (!docId) {
      setOnPositionChange(null);
      return;
    }

    let timeoutId: number | null = null;
    setOnPositionChange((pos) => {
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => {
        updateDocumentResume(docId, pos);
      }, 600);
    });

    return () => {
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      setOnPositionChange(null);
    };
  }, [docId]);

  // Lock body scroll while loading modal is visible
  useEffect(() => {
    if (!loading) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [loading]);

  const openDocument = async (
    name: string,
    type: StoredDocument["type"],
    parsed: ParsedPage[]
  ) => {
    const newId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const wordCount = countWords(parsed);

    const doc: StoredDocument = {
      id: newId,
      name,
      type,
      pages: parsed,
      wordCount,
      lastOpenedAt: Date.now(),
      resumePosition: null,
    };

    stopSpeech();
    setDocId(newId);
    setPages(parsed);
    setFileName(name);
    setStartPage(1);
    setCurrentPage(parsed[0]?.page ?? 1);
    setResumePosition(null);
    setResumeBanner(null);
    setSearchQuery("");

    await saveDocument(doc);
    setRecentDocs(await listDocuments());
    showToast(`Loaded "${name}" (${parsed.length} ${parsed.length === 1 ? "page" : "pages"})`, "success");
  };

  const runImageOcr = async (file: File, settings: OcrSettings) => {
    setPendingImageFile(null);
    setLoading(true);
    setParseProgress({ status: `Preparing ${file.name}…`, progress: 5 });

    try {
      const { ocrImage } = await import("@/lib/parsers/ocrImage");
      const result = await ocrImage(file, setParseProgress, settings);

      if (result.pages.length === 0 || result.pages.every((p) => !p.text.trim())) {
        showToast("No readable text found in this image. Try adjusting crop or contrast.", "error");
        return;
      }

      setSourceImageUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(file);
      });

      await openDocument(file.name, "image", result.pages);
      if (result.engine === "native") {
        showToast("Read using your device's built-in TextDetector.", "success");
      } else if (result.confidence < 75) {
        showToast(
          `OCR confidence is ${Math.round(result.confidence)}%. Uncertain words are underlined — click "Edit text" to review side-by-side.`,
          "info"
        );
      }
    } catch (err) {
      console.error("Failed to OCR image:", err);
      showToast("Could not read text from this image.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = async (file: File) => {
    const docType = detectDocType(file);
    if (docType === "image") {
      // Open Crop / Rotate / Contrast / Language / Mode modal before OCR
      setPendingImageFile(file);
      return;
    }

    setSourceImageUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });

    setLoading(true);
    setParseProgress({ status: `Opening ${file.name}…`, progress: 0 });

    try {
      let parsed: ParsedPage[] = [];

      if (docType === "pdf") {
        const { parsePdf } = await import("@/lib/parsers/parsePdf");
        parsed = await parsePdf(file, setParseProgress);
      } else if (docType === "docx") {
        parsed = await parseDocx(file, setParseProgress);
      } else {
        setParseProgress({ status: "Reading text file…", progress: 50 });
        parsed = await parseTextFile(file);
      }

      if (parsed.length === 0 || parsed.every((p) => !p.text.trim())) {
        showToast(
          docType === "pdf"
            ? "No readable text found in this PDF. It may be a scanned image."
            : "No readable text found in this file.",
          "error"
        );
        return;
      }

      await openDocument(file.name, docType, parsed);
    } catch (err) {
      console.error("Failed to parse file:", err);
      showToast(
        "Could not read this file. Please make sure it isn't corrupted or password-protected.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeviceCopiedText = async (file: File, text: string) => {
    setPendingImageFile(null);
    const parsed = parsePlainText(text);
    if (parsed.length === 0) {
      showToast("No readable text found.", "error");
      return;
    }

    setSourceImageUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });

    await openDocument(file.name, "image", parsed);
  };

  const handlePasteText = async (title: string, text: string) => {
    const parsed = parsePlainText(text);
    if (parsed.length === 0) {
      showToast("No readable text found.", "error");
      return;
    }
    await openDocument(title, "paste", parsed);
  };

  const handleOpenRecent = (doc: StoredDocument) => {
    stopSpeech();
    setDocId(doc.id);
    setPages(doc.pages);
    setFileName(doc.name);
    setStartPage(1);
    setCurrentPage(doc.pages[0]?.page ?? 1);
    setResumePosition(doc.resumePosition ?? null);
    setSearchQuery("");

    if (doc.resumePosition && (doc.resumePosition.page > 1 || doc.resumePosition.charOffset > 0)) {
      setResumeBanner(doc.resumePosition);
    } else {
      setResumeBanner(null);
    }
  };

  const handleDeleteRecent = async (id: string) => {
    await deleteDocument(id);
    setRecentDocs(await listDocuments());
    if (docId === id) {
      setDocId(null);
    }
    showToast("Removed from recent documents.", "info");
  };

  const handleClearDocument = () => {
    stopSpeech();
    setSourceImageUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setDocId(null);
    setPages([]);
    setFileName("");
    setStartPage(1);
    setCurrentPage(1);
    setResumePosition(null);
    setResumeBanner(null);
    setSearchQuery("");
  };

  const handleUpdatePageText = async (pageNumber: number, newText: string) => {
    const updated = pages.map((p) =>
      p.page === pageNumber ? { ...p, text: newText, ocrWords: undefined } : p
    );
    setPages(updated);
    if (docId) {
      await updateDocumentPages(docId, updated);
      setRecentDocs(await listDocuments());
    }
    showToast(`Saved edits to Page ${pageNumber}.`, "success");
  };

  const hasDocument = visiblePages.length > 0 && pages.length > 0;

  return (
    <>
      {pendingImageFile && (
        <ImageOcrModal
          file={pendingImageFile}
          onConfirm={(settings) => runImageOcr(pendingImageFile, settings)}
          onUseText={(text) => handleDeviceCopiedText(pendingImageFile, text)}
          onCancel={() => setPendingImageFile(null)}
        />
      )}
      {loading && <LoaderModal progress={parseProgress} />}

      <main className="relative flex flex-col py-6 w-[94%] px-2 sm:px-6 md:max-w-4xl mx-auto">
        {!hasDocument ? (
          <>
            <header className="text-center mb-6">
              <h1 className="text-3xl sm:text-4xl font-bold text-white drop-shadow mb-2">
                Welcome to Talking File
              </h1>
              <p className="text-base sm:text-lg text-white/85">
                Upload PDF, DOCX, Images (OCR), or Text files and listen instantly.
              </p>
            </header>

            <FileUpload
              onFileSelect={handleFileSelect}
              onPasteText={handlePasteText}
              onError={(msg) => showToast(msg, "error")}
            />

            <RecentDocuments
              docs={recentDocs}
              onOpen={handleOpenRecent}
              onDelete={handleDeleteRecent}
            />
          </>
        ) : (
          <div className="space-y-4">
            <ReaderHeader
              title={fileName || "Reading Mode"}
              currentPage={currentPage}
              totalPages={pages.length}
              onClearDocument={handleClearDocument}
            />
            <FloatingSearch />

            {resumeBanner && (
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-amber-100 border border-amber-300 text-amber-950 text-sm shadow">
                <span>
                  You left off on <strong>Page {resumeBanner.page}</strong>.
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      speakPages(visiblePages, {
                        startPage: resumeBanner.page,
                        startCharOffset: resumeBanner.charOffset,
                      });
                      setResumeBanner(null);
                    }}
                    className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-semibold cursor-pointer"
                  >
                    ▶ Resume
                  </button>
                  <button
                    type="button"
                    onClick={() => setResumeBanner(null)}
                    className="px-2.5 py-1 rounded-lg border border-amber-400 hover:bg-amber-200 cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            <WordTracker pages={visiblePages} />
            <ParsedText
              pages={visiblePages}
              sourceImageUrl={sourceImageUrl}
              onUpdatePageText={handleUpdatePageText}
            />
          </div>
        )}
      </main>
    </>
  );
}
