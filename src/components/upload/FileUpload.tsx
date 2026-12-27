"use client";

import { useEffect, useState } from "react";
import { FileUploadProps } from "@/types";
import { FileUploadButton } from "@/components/ui/FileUploadButton";

const ALLOWED_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/png",
  "image/jpeg",
  "image/jpg",
  "text/plain",
  "text/markdown",
];

const ALLOWED_EXTENSIONS = [".pdf", ".docx", ".png", ".jpg", ".jpeg", ".txt", ".md"];

function isAllowedFile(file: File): boolean {
  if (ALLOWED_TYPES.includes(file.type)) return true;
  const lower = file.name.toLowerCase();
  return ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export default function FileUpload({
  onFileSelect,
  onPasteText,
  onError,
}: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [showPaste, setShowPaste] = useState(false);
  const [showDeviceTip, setShowDeviceTip] = useState(false);
  const [pasteTitle, setPasteTitle] = useState("");
  const [pasteBody, setPasteBody] = useState("");

  // Global Ctrl+V / Cmd+V support for images or text copied from OS OCR tools
  useEffect(() => {
    const handleGlobalPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (isTyping) return;

      const items = e.clipboardData?.items;
      if (!items) return;

      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const imgFile = item.getAsFile();
          if (imgFile) {
            e.preventDefault();
            onFileSelect(imgFile);
            return;
          }
        }
      }

      const pastedText = e.clipboardData?.getData("text/plain")?.trim();
      if (pastedText) {
        e.preventDefault();
        onPasteText("Pasted Text", pastedText);
      }
    };

    window.addEventListener("paste", handleGlobalPaste);
    return () => window.removeEventListener("paste", handleGlobalPaste);
  }, [onFileSelect, onPasteText]);

  const handleClipboardButton = async () => {
    try {
      if (!navigator.clipboard?.readText) {
        setShowPaste(true);
        return;
      }
      const text = (await navigator.clipboard.readText()).trim();
      if (!text) {
        onError("Clipboard is empty. Copy text first or paste manually.");
        setShowPaste(true);
        return;
      }
      onPasteText("Clipboard Text", text);
    } catch {
      // Permission denied or unavailable — fall back to manual paste box
      setShowPaste(true);
    }
  };

  const validateAndSelect = (file: File | undefined) => {
    if (!file) return;
    if (!isAllowedFile(file)) {
      onError("Unsupported file type. Please choose a PDF, DOCX, PNG, JPG, TXT, or MD file.");
      return;
    }
    onFileSelect(file);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    validateAndSelect(e.target.files?.[0]);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    validateAndSelect(e.dataTransfer.files?.[0]);
  };

  const handlePasteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pasteBody.trim();
    if (!cleaned) {
      onError("Please paste some text before starting.");
      return;
    }
    onPasteText(pasteTitle.trim() || "Pasted Text", cleaned);
    setPasteTitle("");
    setPasteBody("");
    setShowPaste(false);
  };

  return (
    <div className="mb-6 space-y-4">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`rounded-2xl border-2 border-dashed p-5 transition-all ${
          isDragging
            ? "border-sky-400 bg-sky-500/15 scale-[1.01]"
            : "border-white/30 bg-white/10"
        }`}
      >
        <FileUploadButton onFileChange={handleChange} />
        <p className="text-center text-sm text-gray-200 mt-3">
          {isDragging ? "Drop your file here to open it" : "or drag & drop a file anywhere in this box"}
        </p>

        {/* Supported format chips */}
        <div className="flex flex-wrap justify-center gap-2 mt-4">
          {["PDF", "DOCX", "PNG / JPG (OCR)", "TXT / MD"].map((label) => (
            <span
              key={label}
              className="px-2.5 py-0.5 text-xs font-medium rounded-full bg-white/15 text-white/90 border border-white/20"
            >
              {label}
            </span>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5 mt-4">
          <button
            type="button"
            onClick={handleClipboardButton}
            className="text-sm font-medium px-3.5 py-1.5 rounded-lg bg-sky-500 text-white hover:bg-sky-600 cursor-pointer transition"
          >
            📎 Paste Clipboard (Ctrl+V)
          </button>
          <button
            type="button"
            onClick={() => setShowPaste((prev) => !prev)}
            className="text-sm font-medium px-3.5 py-1.5 rounded-lg bg-white/90 text-slate-900 hover:bg-white cursor-pointer transition"
          >
            {showPaste ? "Hide Paste Box" : "✎ Type / Paste Text"}
          </button>
          <button
            type="button"
            onClick={() => setShowDeviceTip((prev) => !prev)}
            className="text-xs font-medium px-3 py-1.5 rounded-lg bg-white/15 text-white border border-white/25 hover:bg-white/25 cursor-pointer transition"
          >
            ? Handwritten Tips
          </button>
        </div>

        <p className="text-center text-xs text-white/75 mt-2.5">
          🔒 100% processed locally in your browser — no AI model or cloud API
        </p>

        {showDeviceTip && (
          <div className="mt-3 max-w-xl mx-auto p-3.5 rounded-xl bg-slate-900/70 border border-white/20 text-xs text-white/90 space-y-1.5 text-left">
            <p className="font-semibold text-amber-200">
              Best accuracy for handwritten photos using your device&apos;s built-in tools:
            </p>
            <ul className="list-disc list-inside space-y-1 text-white/85">
              <li>
                <strong>Windows:</strong> Open image → press{" "}
                <kbd className="px-1 py-0.5 rounded bg-white/15">Win+Shift+S</kbd>{" "}
                → click <em>Text Actions</em> → Copy → press{" "}
                <kbd className="px-1 py-0.5 rounded bg-white/15">Ctrl+V</kbd> here.
              </li>
              <li>
                <strong>iPhone / Mac:</strong> Open in Photos → tap/select text (Live Text) → Copy → Paste here.
              </li>
              <li>
                <strong>Android:</strong> Open with Google Lens → select text → Copy → Paste here.
              </li>
            </ul>
          </div>
        )}

        {showPaste && (
          <form onSubmit={handlePasteSubmit} className="mt-4 space-y-3 text-left max-w-2xl mx-auto">
            <input
              type="text"
              value={pasteTitle}
              onChange={(e) => setPasteTitle(e.target.value)}
              placeholder="Title (optional)"
              className="w-full px-3 py-2 rounded-lg bg-white/95 text-slate-900 placeholder:text-slate-400 text-sm border border-gray-300 focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
            <textarea
              value={pasteBody}
              onChange={(e) => setPasteBody(e.target.value)}
              placeholder="Paste or type text to read aloud…"
              rows={5}
              className="w-full px-3 py-2 rounded-lg bg-white/95 text-slate-900 placeholder:text-slate-400 text-sm border border-gray-300 focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPaste(false)}
                className="px-3 py-1.5 rounded-lg text-sm bg-white/20 text-white hover:bg-white/30 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg text-sm font-semibold bg-emerald-500 text-white hover:bg-emerald-600 cursor-pointer"
              >
                Open in Reader
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
