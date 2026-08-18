"use client";

import { useAtom } from "jotai";
import {
  activeDocumentAtom,
  activeTabAtom,
  currentPageAtom,
  fileNameAtom,
  libraryDocumentsAtom,
  pagesAtom,
  searchQueryAtom,
  startPageAtom,
} from "@/store/readerAtoms";
import { LibraryDocument } from "@/types";
import { deleteLibraryDocument } from "@/utils/libraryStorage";
import FileUpload from "./FileUpload";

interface LibraryViewProps {
  onSelectDocument: (doc: LibraryDocument) => void;
  onFileSelect: (file: File) => void;
}

export default function LibraryView({
  onSelectDocument,
  onFileSelect,
}: LibraryViewProps) {
  const [libraryDocs, setLibraryDocs] = useAtom(libraryDocumentsAtom);
  const [searchQuery, setSearchQuery] = useAtom(searchQueryAtom);

  const filteredDocs = libraryDocs.filter((doc) =>
    doc.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleDelete = (e: React.MouseEvent, docId: string) => {
    e.stopPropagation();
    if (confirm("Are you sure you want to remove this document from your library?")) {
      const updated = deleteLibraryDocument(docId);
      setLibraryDocs(updated);
    }
  };

  const getFileTypeBadge = (type: string) => {
    if (type.includes("pdf")) return "bg-red-950/70 text-red-400 border-red-800";
    if (type.includes("word") || type.includes("docx")) return "bg-blue-950/70 text-blue-400 border-blue-800";
    return "bg-purple-950/70 text-purple-400 border-purple-800";
  };

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/60 p-4 rounded-2xl border border-slate-800 backdrop-blur-md">
        <div>
          <h2 className="text-xl font-black text-white flex items-center gap-2">
            <span>📚</span> Your Local Library
          </h2>
          <p className="text-xs text-slate-400">
            {libraryDocs.length} {libraryDocs.length === 1 ? "document" : "documents"} saved on your device
          </p>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          {/* Search bar */}
          <div className="relative flex-1 md:w-64">
            <span className="absolute left-3 top-2.5 text-xs text-slate-400">🔍</span>
            <input
              type="text"
              placeholder="Search library..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-slate-800/80 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-400 focus:outline-none focus:border-amber-500 transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-2 text-xs text-slate-400 hover:text-white"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Grid of Documents */}
      {filteredDocs.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDocs.map((doc) => {
            const lastPage = doc.lastReadPage || 1;
            const totalPages = doc.pages?.length || doc.stats?.pageCount || 1;
            const progress = doc.progressPercentage || Math.round((lastPage / totalPages) * 100);

            return (
              <div
                key={doc.id}
                onClick={() => onSelectDocument(doc)}
                className="group relative flex flex-col justify-between p-5 rounded-2xl bg-slate-900/80 border border-slate-800 hover:border-amber-500/50 transition-all duration-200 cursor-pointer shadow-lg hover:shadow-amber-500/10 hover:-translate-y-1"
              >
                {/* Top Info */}
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className={`text-[10px] font-bold border px-2 py-0.5 rounded-md uppercase ${getFileTypeBadge(doc.type)}`}>
                      {doc.type.includes("pdf") ? "PDF" : doc.type.includes("word") || doc.type.includes("docx") ? "DOCX" : "IMAGE"}
                    </span>

                    <button
                      onClick={(e) => handleDelete(e, doc.id)}
                      title="Delete document"
                      className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-400 p-1 transition-all rounded hover:bg-slate-800 cursor-pointer"
                    >
                      🗑️
                    </button>
                  </div>

                  <h3 className="font-bold text-slate-100 text-base line-clamp-2 group-hover:text-amber-400 transition-colors">
                    {doc.name}
                  </h3>

                  <div className="flex items-center gap-3 text-xs text-slate-400">
                    <span>📄 {totalPages} pages</span>
                    <span>•</span>
                    <span>⏱️ ~{doc.stats?.estimatedDurationMinutes || 1} min</span>
                  </div>
                </div>

                {/* Bottom Progress */}
                <div className="mt-4 pt-3 border-t border-slate-800/80 space-y-1.5">
                  <div className="flex justify-between items-center text-[11px] text-slate-400">
                    <span>Page {lastPage} of {totalPages}</span>
                    <span className="font-bold text-amber-400">{progress}%</span>
                  </div>

                  <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-amber-500 to-orange-500 h-full rounded-full transition-all duration-300"
                      style={{ width: `${Math.min(100, Math.max(3, progress))}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : libraryDocs.length > 0 ? (
        <div className="text-center py-12 bg-slate-900/40 rounded-2xl border border-slate-800 space-y-2">
          <p className="text-slate-400">No documents found matching "{searchQuery}"</p>
          <button
            onClick={() => setSearchQuery("")}
            className="text-xs text-amber-400 hover:underline font-semibold"
          >
            Clear Search
          </button>
        </div>
      ) : (
        /* Empty State */
        <div className="text-center py-12 px-6 bg-slate-900/40 rounded-3xl border border-dashed border-slate-800 space-y-4">
          <div className="w-16 h-16 mx-auto rounded-full bg-slate-800 flex items-center justify-center text-3xl">
            📂
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-white">Your library is empty</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Upload any PDF, DOCX, or scanned image file to start reading and listening locally.
            </p>
          </div>
          <div className="pt-2 max-w-md mx-auto">
            <FileUpload onFileSelect={onFileSelect} />
          </div>
        </div>
      )}
    </div>
  );
}
