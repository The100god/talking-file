"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { getDefaultStore, useAtom } from "jotai";
import FileUpload from "@/components/FileUpload";
import AppNavigation from "@/components/AppNavigation";
import SmartResumeCard from "@/components/SmartResumeCard";
import DocumentOverview from "@/components/DocumentOverview";
import LibraryView from "@/components/LibraryView";
import { parseDocx } from "@/utils/parseDocx";
import {
  activeDocumentAtom,
  activeTabAtom,
  currentPageAtom,
  fileNameAtom,
  libraryDocumentsAtom,
  loadingAtom,
  pagesAtom,
  startPageAtom,
  visiblePagesAtom,
} from "@/store/readerAtoms";
import { LibraryDocument, ParsedPage } from "@/types";
import {
  calculateDocumentStats,
  getLibraryDocuments,
  getMostRecentDocument,
  saveLibraryDocument,
} from "@/utils/libraryStorage";
import { stopSpeech } from "@/utils/speakText";

const ParsedText = dynamic(() => import("@/components/ParsedText"), { ssr: false });
const ReaderHeader = dynamic(() => import("@/components/ReaderHeader"), {
  ssr: false,
  loading: () => <div className="p-4 text-center text-slate-400">Loading Header...</div>,
});
const WordTracker = dynamic(() => import("@/components/WordTracker"), { ssr: false });
const LoaderModal = dynamic(() => import("@/components/LoaderModal"), { ssr: false });

export default function Home() {
  const [pages, setPages] = useAtom(pagesAtom);
  const [, setStartPage] = useAtom(startPageAtom);
  const [fileName, setFileName] = useAtom(fileNameAtom);
  const [visiblePages] = useAtom(visiblePagesAtom);
  const [currentPage, setCurrentPage] = useAtom(currentPageAtom);
  const [loading, setLoading] = useAtom(loadingAtom);
  const [activeTab, setActiveTab] = useAtom(activeTabAtom);
  const [, setLibraryDocs] = useAtom(libraryDocumentsAtom);
  const [activeDoc, setActiveDoc] = useAtom(activeDocumentAtom);
  const [recentDoc, setRecentDoc] = useState<LibraryDocument | null>(null);

  // Load library documents and initial setup on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      speechSynthesis?.getVoices();
      const loadedDocs = getLibraryDocuments();
      setLibraryDocs(loadedDocs);

      const recent = getMostRecentDocument();
      if (recent) {
        setRecentDoc(recent);
      }
    }
  }, [setLibraryDocs]);

  // Lock scroll during loading
  useEffect(() => {
    if (loading) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
  }, [loading]);

  // Handle document upload
  const handleFileSelect = async (file: File) => {
    stopSpeech(true);
    setLoading(true);
    setPages([]);
    setFileName(file.name);
    setStartPage(1);

    try {
      let parsed: ParsedPage[] = [];
      if (file.type === "application/pdf") {
        const { parsePdf } = await import("@/utils/parsePdf");
        parsed = await parsePdf(file);
      } else if (file.type.includes("image")) {
        const { ocrImage } = await import("@/utils/ocrImage");
        parsed = await ocrImage(file);
      } else {
        parsed = await parseDocx(file);
      }

      setPages(parsed);

      // Create new Library Document object
      const stats = calculateDocumentStats(parsed);
      const newDoc: LibraryDocument = {
        id: "doc_" + Date.now() + "_" + Math.random().toString(36).substr(2, 5),
        name: file.name,
        type: file.type || "pdf",
        size: file.size,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        pages: parsed,
        stats,
        lastReadPage: 1,
        lastWordIndex: 0,
        progressPercentage: 0,
      };

      const updatedLibrary = saveLibraryDocument(newDoc);
      setLibraryDocs(updatedLibrary);
      getDefaultStore().set(activeDocumentAtom, newDoc);
      setActiveDoc(newDoc);
      setRecentDoc(newDoc);
      setActiveTab("overview");
    } catch (err) {
      console.error("Failed to parse file:", err);
      alert("An error occurred while parsing the file.");
    } finally {
      setLoading(false);
    }
  };

  // Open a specific document from Library or Smart Resume
  const handleOpenDocument = (doc: LibraryDocument) => {
    stopSpeech(true);
    getDefaultStore().set(activeDocumentAtom, doc);
    setActiveDoc(doc);
    setFileName(doc.name);
    setPages(doc.pages || []);
    const startPage = doc.lastReadPage || 1;
    setStartPage(startPage);
    setCurrentPage(startPage);
    setActiveTab("overview");
  };

  // Start Reading mode
  const handleStartReading = () => {
    setActiveTab("reader");
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-amber-500 selection:text-slate-950">
      {loading && <LoaderModal />}

      {/* Top Header Navigation */}
      <AppNavigation />

      {/* Main Content Area */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 lg:p-8 flex flex-col">
        {/* VIEW 1: HOME VIEW */}
        {activeTab === "home" && (
          <div className="space-y-8 my-auto">
            {/* Hero Section */}
            <div className="text-center space-y-4 max-w-2xl mx-auto pt-4">
              <span className="inline-block text-xs font-extrabold uppercase tracking-widest bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 px-3.5 py-1 rounded-full shadow-lg shadow-orange-500/20">
                100% Free & Privacy-First Document Reader
              </span>
              <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-tight">
                Your documents. <br />
                <span className="bg-gradient-to-r from-amber-400 via-orange-400 to-red-400 bg-clip-text text-transparent">
                  Now they can talk.
                </span>
              </h1>
              <p className="text-sm sm:text-base text-slate-400 max-w-lg mx-auto">
                Read, listen, and remember your PDFs, DOCX files, and scanned images offline with instant word highlighting.
              </p>
            </div>

            {/* Smart Resume Hero Card (if available) */}
            {recentDoc && (
              <div className="max-w-3xl mx-auto">
                <SmartResumeCard
                  recentDoc={recentDoc}
                  onContinue={handleOpenDocument}
                />
              </div>
            )}

            {/* Upload Area */}
            <div className="max-w-2xl mx-auto w-full">
              <FileUpload onFileSelect={handleFileSelect} />
            </div>

            {/* Feature highlights */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 max-w-3xl mx-auto text-center pt-4">
              <div className="p-3 rounded-xl bg-slate-900/40 border border-slate-800 text-xs text-slate-300">
                🔒 <strong>100% Private</strong> <br />
                <span className="text-[10px] text-slate-500">No servers required</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-900/40 border border-slate-800 text-xs text-slate-300">
                ⚡ <strong>Instant Speech</strong> <br />
                <span className="text-[10px] text-slate-500">Native browser TTS</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-900/40 border border-slate-800 text-xs text-slate-300">
                📴 <strong>Offline Ready</strong> <br />
                <span className="text-[10px] text-slate-500">Works everywhere</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-900/40 border border-slate-800 text-xs text-slate-300">
                🆓 <strong>Free Core</strong> <br />
                <span className="text-[10px] text-slate-500">No paywalls</span>
              </div>
            </div>
          </div>
        )}

        {/* VIEW 2: LIBRARY VIEW */}
        {activeTab === "library" && (
          <LibraryView
            onSelectDocument={handleOpenDocument}
            onFileSelect={handleFileSelect}
          />
        )}

        {/* VIEW 3: OVERVIEW VIEW */}
        {activeTab === "overview" && activeDoc && (
          <DocumentOverview
            doc={activeDoc}
            onStartReading={handleStartReading}
            onBackToLibrary={() => setActiveTab("library")}
          />
        )}

        {/* VIEW 4: READER VIEW */}
        {activeTab === "reader" && (
          <div className="space-y-4 w-full max-w-4xl mx-auto">
            {visiblePages.length > 0 ? (
              <>
                <ReaderHeader
                  title={fileName || activeDoc?.name || "Reading Mode"}
                  currentPage={currentPage}
                  totalPages={visiblePages.length}
                />
                <WordTracker pages={visiblePages} />
                <ParsedText pages={visiblePages} />
              </>
            ) : (
              <div className="text-center py-16 bg-slate-900/40 rounded-2xl border border-slate-800 space-y-4">
                <p className="text-slate-400">No active document loaded in reader.</p>
                <button
                  onClick={() => setActiveTab("library")}
                  className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs"
                >
                  Choose from Library
                </button>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
