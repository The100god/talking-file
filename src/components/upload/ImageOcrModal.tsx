"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  OcrCropRect,
  OcrLanguage,
  OcrMode,
  OcrSettings,
} from "@/types";
import {
  DEFAULT_OCR_SETTINGS,
  hasNativeTextDetector,
  loadImageFromFile,
  renderPreprocessedCanvas,
} from "@/lib/parsers/ocrImage";
import CustomSelect from "@/components/ui/CustomSelect";

interface ImageOcrModalProps {
  file: File;
  onConfirm: (settings: OcrSettings) => void;
  onUseText?: (text: string) => void;
  onCancel: () => void;
}

type ModalTab = "ocr" | "device-copy";

function getDeviceCopyHint(): string {
  if (typeof navigator === "undefined") {
    return "Copy text from the image using your device's built-in tool, then paste below.";
  }
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) {
    return "Tap & hold text on the image below (Live Text) → Select All → Copy.";
  }
  if (/Android/i.test(ua)) {
    return "Long-press the image below → Google Lens / Copy text.";
  }
  if (/Macintosh|Mac OS X/i.test(ua)) {
    return "Right-click or hover text on the image below (Live Text) → Copy, or use Chrome Lens.";
  }
  return 'Right-click the image → "Search with Google Lens", or press Win+Shift+S → Text Actions → Copy.';
}

export default function ImageOcrModal({
  file,
  onConfirm,
  onUseText,
  onCancel,
}: ImageOcrModalProps) {
  const [activeTab, setActiveTab] = useState<ModalTab>("ocr");
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [rawImageUrl, setRawImageUrl] = useState<string | null>(null);
  const [deviceText, setDeviceText] = useState("");
  const [autoPastedNotice, setAutoPastedNotice] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSettledOpen, setSettingsSettledOpen] = useState(false);
  const initialClipboardRef = useRef<string | null>(null);

  const [rotation, setRotation] = useState(DEFAULT_OCR_SETTINGS.rotation);
  const [contrast, setContrast] = useState(DEFAULT_OCR_SETTINGS.contrast);
  const [language, setLanguage] = useState<OcrLanguage>(
    DEFAULT_OCR_SETTINGS.language
  );
  const [mode, setMode] = useState<OcrMode>(DEFAULT_OCR_SETTINGS.mode);
  const [crop, setCrop] = useState<OcrCropRect | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);

  // Interactive crop drag state (normalized 0..1)
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(
    null
  );
  const [dragCurrent, setDragCurrent] = useState<{ x: number; y: number } | null>(
    null
  );

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  const nativeAvailable = useMemo(() => hasNativeTextDetector(), []);
  const deviceHint = useMemo(() => getDeviceCopyHint(), []);

  useEffect(() => {
    let cancelled = false;
    const reader = new FileReader();
    reader.onload = () => {
      if (!cancelled && typeof reader.result === "string") {
        setRawImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    return () => {
      cancelled = true;
    };
  }, [file]);

  // Capture initial clipboard snapshot when switching to Device Copy tab
  // and auto-paste newly copied text when user returns to this tab.
  useEffect(() => {
    if (activeTab !== "device-copy") return;

    const snapshotClipboard = async () => {
      try {
        if (navigator.clipboard?.readText) {
          initialClipboardRef.current = (await navigator.clipboard.readText()).trim();
        }
      } catch {
        initialClipboardRef.current = null;
      }
    };
    snapshotClipboard();

    const tryAutoPaste = async () => {
      try {
        if (!navigator.clipboard?.readText) return;
        const current = (await navigator.clipboard.readText()).trim();
        if (!current) return;
        if (
          initialClipboardRef.current !== null &&
          current === initialClipboardRef.current
        ) {
          return;
        }
        initialClipboardRef.current = current;
        setDeviceText(current);
        setAutoPastedNotice(true);
      } catch {
        // Browser requires a user click permission; fallback button handles it.
      }
    };

    const handleFocus = () => {
      void tryAutoPaste();
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void tryAutoPaste();
      }
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [activeTab]);

  const handleManualPasteClick = async () => {
    try {
      if (!navigator.clipboard?.readText) return;
      const text = (await navigator.clipboard.readText()).trim();
      if (text) {
        setDeviceText(text);
        setAutoPastedNotice(true);
        initialClipboardRef.current = text;
      }
    } catch {
      // Ignore if permission is denied — user can Ctrl+V in textarea.
    }
  };

  useEffect(() => {
    let cancelled = false;
    loadImageFromFile(file).then((img) => {
      if (!cancelled) setImgEl(img);
    });
    return () => {
      cancelled = true;
    };
  }, [file]);

  // Escape closes modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onCancel]);

  // Re-render live preview canvas whenever tab, rotation, contrast, or showOriginal changes
  useEffect(() => {
    if (activeTab !== "ocr" || !imgEl || !previewCanvasRef.current) return;

    const rendered = renderPreprocessedCanvas(imgEl, {
      rotation,
      crop: null,
      contrast: showOriginal ? 0 : contrast,
      maxWidth: 960,
      minWidth: 0,
      padding: 0,
    });

    const target = previewCanvasRef.current;
    target.width = rendered.width;
    target.height = rendered.height;
    const ctx = target.getContext("2d");
    if (ctx) {
      ctx.drawImage(rendered, 0, 0);
    }
  }, [activeTab, imgEl, rotation, contrast, showOriginal]);

  const activeCropRect = useMemo<OcrCropRect | null>(() => {
    if (dragStart && dragCurrent) {
      const x = Math.min(dragStart.x, dragCurrent.x);
      const y = Math.min(dragStart.y, dragCurrent.y);
      const width = Math.abs(dragCurrent.x - dragStart.x);
      const height = Math.abs(dragCurrent.y - dragStart.y);
      if (width > 0.03 && height > 0.03) {
        return { x, y, width, height };
      }
    }
    return crop;
  }, [dragStart, dragCurrent, crop]);

  const getNormalizedPoint = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getNormalizedPoint(e);
    setDragStart(pt);
    setDragCurrent(pt);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStart) return;
    setDragCurrent(getNormalizedPoint(e));
  };

  const handlePointerUp = () => {
    if (dragStart && dragCurrent) {
      const x = Math.min(dragStart.x, dragCurrent.x);
      const y = Math.min(dragStart.y, dragCurrent.y);
      const width = Math.abs(dragCurrent.x - dragStart.x);
      const height = Math.abs(dragCurrent.y - dragStart.y);
      if (width > 0.05 && height > 0.05) {
        setCrop({ x, y, width, height });
      }
    }
    setDragStart(null);
    setDragCurrent(null);
  };

  const languageOptions = [
    { value: "eng", label: "English", description: "Best for English text" },
    { value: "hin", label: "Hindi", description: "Devanagari script" },
    { value: "eng+hin", label: "English + Hindi", description: "Mixed language" },
  ];

  const modeOptions = [
    { value: "block", label: "Single Block", description: "Paragraphs & notes" },
    { value: "auto", label: "Auto Layout", description: "Multi-column & headers" },
    { value: "sparse", label: "Sparse Text", description: "Scattered labels/forms" },
  ];

  const langLabel = languageOptions.find((o) => o.value === language)?.label ?? language;
  const modeLabel = modeOptions.find((o) => o.value === mode)?.label ?? mode;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Prepare image for OCR"
    >
      <div className="bg-white text-slate-900 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92dvh] flex flex-col overflow-hidden">
        {/* Pinned Header */}
        <div className="shrink-0 px-4 sm:px-5 pt-3 pb-2.5 border-b border-gray-200 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm sm:text-lg font-bold text-slate-900 truncate">
                Prepare Image for Reading
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500">
                {activeTab === "ocr" ? (
                  <>
                    Scroll to view full image. Drag to crop.{" "}
                    {nativeAvailable && (
                      <span className="text-emerald-600 font-medium">
                        TextDetector ready.
                      </span>
                    )}
                  </>
                ) : (
                  deviceHint
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={onCancel}
              className="w-8 h-8 shrink-0 rounded-full border border-gray-300 hover:bg-gray-100 text-slate-600 cursor-pointer flex items-center justify-center"
              aria-label="Cancel image upload"
            >
              ✕
            </button>
          </div>

          {onUseText && (
            <div className="inline-flex w-full sm:w-auto p-1 rounded-xl bg-gray-100 border border-gray-200 text-xs sm:text-sm">
              <button
                type="button"
                onClick={() => setActiveTab("ocr")}
                className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg font-medium cursor-pointer transition ${
                  activeTab === "ocr"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Auto Scan (OCR)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("device-copy")}
                className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg font-medium cursor-pointer transition ${
                  activeTab === "device-copy"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Use Device Copy
              </button>
            </div>
          )}
        </div>

        {activeTab === "device-copy" ? (
          <>
            {/* Scrollable body for Device Copy */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-4 bg-gray-50">
              {/* Scrollable real selectable <img> */}
              <div className="rounded-xl border border-gray-300 bg-slate-900 max-h-[45dvh] md:max-h-[56dvh] overflow-auto p-2 flex items-start justify-center">
                {rawImageUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={rawImageUrl}
                    alt={file.name}
                    className="w-full h-auto object-contain rounded select-text"
                  />
                )}
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="device-copy-text"
                    className="text-xs font-semibold text-slate-700"
                  >
                    Copied Text
                  </label>
                  <button
                    type="button"
                    onClick={handleManualPasteClick}
                    className="px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-xs font-medium cursor-pointer transition"
                  >
                    📋 Paste
                  </button>
                </div>

                {autoPastedNotice && (
                  <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                    ✓ Text pasted from clipboard.
                  </p>
                )}

                <textarea
                  id="device-copy-text"
                  value={deviceText}
                  onChange={(e) => {
                    setDeviceText(e.target.value);
                    setAutoPastedNotice(false);
                  }}
                  placeholder="Copy text from the image using Live Text / Google Lens / Snipping Tool — it appears here automatically (or paste with Ctrl+V)."
                  rows={7}
                  className="flex-1 w-full p-3 rounded-xl border border-gray-300 bg-white text-slate-900 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-sky-400 resize-y min-h-[140px]"
                />
              </div>
            </div>

            {/* Pinned Footer */}
            <div className="shrink-0 flex justify-end gap-2 px-4 sm:px-5 py-3 bg-white border-t border-gray-200">
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2 rounded-xl border border-gray-300 bg-white hover:bg-gray-100 text-slate-700 text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!deviceText.trim()}
                onClick={() => onUseText?.(deviceText.trim())}
                className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-45 disabled:cursor-not-allowed text-white text-sm font-semibold shadow cursor-pointer"
              >
                Open in Reader
              </button>
            </div>
          </>
        ) : (
          <>
            {/* Scrollable body for OCR */}
            <div className="flex-1 min-h-0 overflow-y-auto bg-gray-50">
              {/* Scrollable full-image preview container */}
              <div className="bg-slate-900 max-h-[42dvh] sm:max-h-[48dvh] overflow-auto p-3 flex items-start justify-center">
                {!imgEl ? (
                  <p className="text-sm text-slate-300 py-10">Loading preview…</p>
                ) : (
                  <div
                    ref={overlayRef}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    className="relative inline-block max-w-full select-none cursor-crosshair touch-pan-y"
                  >
                    <canvas
                      ref={previewCanvasRef}
                      className="max-w-full h-auto block rounded shadow-lg"
                    />
                    {activeCropRect && (
                      <div
                        className="absolute border-2 border-sky-400 bg-sky-400/10 pointer-events-none shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
                        style={{
                          left: `${activeCropRect.x * 100}%`,
                          top: `${activeCropRect.y * 100}%`,
                          width: `${activeCropRect.width * 100}%`,
                          height: `${activeCropRect.height * 100}%`,
                        }}
                      />
                    )}
                  </div>
                )}
              </div>

              {/* Compact icon-only toolbar on mobile */}
              <div className="px-3 sm:px-5 py-2.5 bg-white border-b border-gray-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRotation((r) => (r + 270) % 360);
                      setCrop(null);
                    }}
                    title="Rotate Left"
                    aria-label="Rotate left"
                    className="px-2.5 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 cursor-pointer text-sm font-medium inline-flex items-center gap-1"
                  >
                    <span aria-hidden="true">↺</span>
                    <span className="hidden sm:inline text-xs">Left</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRotation((r) => (r + 90) % 360);
                      setCrop(null);
                    }}
                    title="Rotate Right"
                    aria-label="Rotate right"
                    className="px-2.5 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 cursor-pointer text-sm font-medium inline-flex items-center gap-1"
                  >
                    <span aria-hidden="true">↻</span>
                    <span className="hidden sm:inline text-xs">Right</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCrop({ x: 0.06, y: 0.04, width: 0.88, height: 0.92 })
                    }
                    title="Trim Edges"
                    aria-label="Trim edges"
                    className="px-2.5 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 cursor-pointer text-sm font-medium inline-flex items-center gap-1"
                  >
                    <span aria-hidden="true">✂</span>
                    <span className="hidden sm:inline text-xs">Trim</span>
                  </button>
                  {crop && (
                    <button
                      type="button"
                      onClick={() => setCrop(null)}
                      title="Reset Crop"
                      aria-label="Reset crop"
                      className="px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 cursor-pointer text-sm font-medium inline-flex items-center gap-1"
                    >
                      <span aria-hidden="true">⟲</span>
                      <span className="hidden sm:inline text-xs">Reset</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowOriginal((v) => !v)}
                  title={showOriginal ? "Show Enhanced" : "Compare Original"}
                  aria-label={showOriginal ? "Show enhanced image" : "Compare original image"}
                  className={`px-2.5 py-1.5 rounded-lg border cursor-pointer text-sm font-medium inline-flex items-center gap-1 ${
                    showOriginal
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-700 border-gray-300 hover:bg-gray-100"
                  }`}
                >
                  <span aria-hidden="true">👁</span>
                  <span className="hidden sm:inline text-xs">
                    {showOriginal ? "Original" : "Compare"}
                  </span>
                </button>
              </div>

              {/* Unified OCR Settings Accordion (collapsible on mobile, always expanded on desktop) */}
              <div className="px-3 sm:px-5 py-3">
                <div className="rounded-xl bg-white border border-gray-200 shadow-sm md:bg-transparent md:border-0 md:shadow-none">
                  <button
                    type="button"
                    onClick={() => {
                      if (settingsOpen) {
                        // Lock overflow-hidden first, then start closing on next frame for zero snap
                        setSettingsSettledOpen(false);
                        window.requestAnimationFrame(() => {
                          setSettingsOpen(false);
                        });
                      } else {
                        setSettingsSettledOpen(false);
                        setSettingsOpen(true);
                      }
                    }}
                    aria-expanded={settingsOpen}
                    className={`md:hidden w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left cursor-pointer transition-colors rounded-xl ${
                      settingsOpen
                        ? "rounded-b-none bg-slate-50 border-b border-gray-200"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800">
                        ⚙ OCR Settings
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {langLabel} · {modeLabel} · Contrast {contrast}%
                      </p>
                    </div>
                    <svg
                      className={`w-4 h-4 shrink-0 text-slate-500 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        settingsOpen ? "rotate-180 text-sky-600" : ""
                      }`}
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path
                        fillRule="evenodd"
                        d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </button>

                  {/* Smooth animated grid-row collapse on mobile; always open on desktop */}
                  <div
                    onTransitionEnd={(e) => {
                      if (e.target === e.currentTarget && e.propertyName === "grid-template-rows" && settingsOpen) {
                        setSettingsSettledOpen(true);
                      }
                    }}
                    className={`grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] md:grid-rows-[1fr] md:opacity-100 ${
                      settingsOpen
                        ? "grid-rows-[1fr] opacity-100"
                        : "grid-rows-[0fr] opacity-0 pointer-events-none md:pointer-events-auto"
                    }`}
                  >
                    <div
                      className={
                        settingsOpen && settingsSettledOpen
                          ? "overflow-visible md:overflow-visible"
                          : "overflow-hidden md:overflow-visible"
                      }
                    >
                      <div
                        className={`px-3.5 py-3.5 md:px-0 md:py-0 space-y-4 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] md:translate-y-0 ${
                          settingsOpen ? "translate-y-0" : "-translate-y-1.5"
                        }`}
                      >
                        {/* Contrast slider */}
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                            <label htmlFor="ocr-contrast" className="font-medium text-slate-700">
                              Contrast: <span className="tabular-nums">{contrast}%</span>
                            </label>
                            <div className="flex items-center gap-1.5 text-xs">
                              {[
                                { label: "Original", val: 0 },
                                { label: "Auto", val: 55 },
                                { label: "B&W", val: 90 },
                              ].map((preset) => (
                                <button
                                  key={preset.label}
                                  type="button"
                                  onClick={() => {
                                    setShowOriginal(false);
                                    setContrast(preset.val);
                                  }}
                                  className={`px-2 py-0.5 rounded border cursor-pointer ${
                                    !showOriginal && contrast === preset.val
                                      ? "bg-sky-600 text-white border-sky-600"
                                      : "bg-white text-slate-600 border-gray-300 hover:bg-gray-100"
                                  }`}
                                >
                                  {preset.label}
                                </button>
                              ))}
                            </div>
                          </div>
                          <input
                            id="ocr-contrast"
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={contrast}
                            onChange={(e) => {
                              setShowOriginal(false);
                              setContrast(Number(e.target.value));
                            }}
                            className="w-full accent-sky-600 cursor-pointer"
                          />
                        </div>

                        {/* OCR Language & Mode */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-1">
                          <div className="space-y-1">
                            <span className="text-xs font-medium text-slate-600">
                              OCR Language
                            </span>
                            <CustomSelect
                              value={language}
                              options={languageOptions}
                              onChange={(v) => setLanguage(v as OcrLanguage)}
                              ariaLabel="OCR Language"
                              placement="top"
                              className="w-full"
                            />
                          </div>
                          <div className="space-y-1">
                            <span className="text-xs font-medium text-slate-600">
                              Layout Mode
                            </span>
                            <CustomSelect
                              value={mode}
                              options={modeOptions}
                              onChange={(v) => setMode(v as OcrMode)}
                              ariaLabel="OCR Layout Mode"
                              placement="top"
                              className="w-full"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Pinned Footer */}
            <div className="shrink-0 flex justify-end gap-2 px-4 sm:px-5 py-3 bg-white border-t border-gray-200">
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2 rounded-xl border border-gray-300 bg-white hover:bg-gray-100 text-slate-700 text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  onConfirm({
                    language,
                    mode,
                    contrast,
                    rotation,
                    crop,
                  })
                }
                className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold shadow cursor-pointer"
              >
                Read Image Text
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
