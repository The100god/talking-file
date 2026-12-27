"use client";

import {
  OcrCropRect,
  OcrLanguage,
  OcrMode,
  OcrSettings,
  OcrWordInfo,
  ParseProgress,
  ParsedPage,
} from "@/types";
import { createWorker, PSM } from "tesseract.js";

const CHUNK_SIZE = 1200;

export const DEFAULT_OCR_SETTINGS: OcrSettings = {
  language: "eng",
  mode: "block",
  contrast: 55,
  rotation: 0,
  crop: null,
};

interface BrowserTextDetection {
  rawValue?: string;
}

interface BrowserTextDetector {
  detect(image: ImageBitmapSource): Promise<BrowserTextDetection[]>;
}

type WindowWithTextDetector = Window & {
  TextDetector?: new () => BrowserTextDetector;
};

/**
 * Checks if the browser supports the native Shape Detection TextDetector API.
 */
export function hasNativeTextDetector(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof (window as WindowWithTextDetector).TextDetector === "function"
  );
}

/**
 * Loads an image File into an HTMLImageElement.
 */
export function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not load image file for OCR."));
    };
    img.src = url;
  });
}

/**
 * Renders an image with rotation, crop, illumination normalization, and
 * user-adjustable contrast onto a canvas so both the live preview modal
 * and OCR engine share the exact same preprocessing pipeline.
 */
export function renderPreprocessedCanvas(
  img: HTMLImageElement,
  options: {
    rotation?: number;
    crop?: OcrCropRect | null;
    contrast?: number; // 0..100
    maxWidth?: number;
    minWidth?: number;
    padding?: number;
  }
): HTMLCanvasElement {
  const rotation = ((options.rotation ?? 0) % 360 + 360) % 360;
  const contrast = Math.min(100, Math.max(0, options.contrast ?? 55));
  const padding = options.padding ?? 28;
  const maxWidth = options.maxWidth ?? 2400;
  const minWidth = options.minWidth ?? 1600;

  // Step 1: draw rotated image onto a temporary canvas
  const swapDims = rotation === 90 || rotation === 270;
  const rotW = swapDims ? img.naturalHeight : img.naturalWidth;
  const rotH = swapDims ? img.naturalWidth : img.naturalHeight;

  const rotCanvas = document.createElement("canvas");
  rotCanvas.width = rotW;
  rotCanvas.height = rotH;
  const rotCtx = rotCanvas.getContext("2d");
  if (!rotCtx) return rotCanvas;

  rotCtx.translate(rotW / 2, rotH / 2);
  rotCtx.rotate((rotation * Math.PI) / 180);
  rotCtx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

  // Step 2: compute crop rectangle in rotated coordinates
  const crop = options.crop;
  const sx = crop ? Math.max(0, Math.round(crop.x * rotW)) : 0;
  const sy = crop ? Math.max(0, Math.round(crop.y * rotH)) : 0;
  const sw = crop
    ? Math.max(20, Math.min(rotW - sx, Math.round(crop.width * rotW)))
    : rotW;
  const sh = crop
    ? Math.max(20, Math.min(rotH - sy, Math.round(crop.height * rotH)))
    : rotH;

  // Step 3: scale for crisp OCR resolution (or smaller for live preview)
  let scale = 1;
  if (sw < minWidth) {
    scale = Math.min(2.5, minWidth / sw);
  } else if (sw > maxWidth) {
    scale = maxWidth / sw;
  }

  const drawW = Math.round(sw * scale);
  const drawH = Math.round(sh * scale);
  const canvasW = drawW + padding * 2;
  const canvasH = drawH + padding * 2;

  const canvas = document.createElement("canvas");
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return rotCanvas;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvasW, canvasH);
  ctx.drawImage(rotCanvas, sx, sy, sw, sh, padding, padding, drawW, drawH);

  // When contrast === 0, return clean cropped/rotated color image
  if (contrast <= 0) return canvas;

  // Step 4: illumination normalization (removes uneven shadows/gray paper)
  const bgScale = 16;
  const bgW = Math.max(8, Math.round(canvasW / bgScale));
  const bgH = Math.max(8, Math.round(canvasH / bgScale));

  const bgCanvas = document.createElement("canvas");
  bgCanvas.width = bgW;
  bgCanvas.height = bgH;
  const bgCtx = bgCanvas.getContext("2d", { willReadFrequently: true });

  let bgData: Uint8ClampedArray | null = null;
  if (bgCtx) {
    bgCtx.filter = "blur(2px)";
    bgCtx.drawImage(canvas, 0, 0, bgW, bgH);
    bgCtx.filter = "none";

    const normCanvas = document.createElement("canvas");
    normCanvas.width = canvasW;
    normCanvas.height = canvasH;
    const normCtx = normCanvas.getContext("2d", { willReadFrequently: true });
    if (normCtx) {
      normCtx.drawImage(bgCanvas, 0, 0, canvasW, canvasH);
      bgData = normCtx.getImageData(0, 0, canvasW, canvasH).data;
    }
  }

  const imageData = ctx.getImageData(0, 0, canvasW, canvasH);
  const data = imageData.data;

  const gray = new Float32Array(canvasW * canvasH);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    if (bgData) {
      const bgLum = Math.max(
        30,
        0.299 * bgData[i] + 0.587 * bgData[i + 1] + 0.114 * bgData[i + 2]
      );
      gray[p] = Math.min(255, (lum / bgLum) * 248);
    } else {
      gray[p] = lum;
    }
  }

  const hist = new Uint32Array(256);
  for (let p = 0; p < gray.length; p++) {
    hist[Math.min(255, Math.max(0, Math.round(gray[p])))]++;
  }

  const totalPixels = gray.length;
  const percentile = (pct: number) => {
    const target = totalPixels * pct;
    let sum = 0;
    for (let i = 0; i < 256; i++) {
      sum += hist[i];
      if (sum >= target) return i;
    }
    return 255;
  };

  // Scale thresholds smoothly based on user's contrast slider (0..100)
  const strength = contrast / 100; // 0..1
  const blackPoint = Math.min(185, percentile(0.005 + strength * 0.02));
  const whitePoint = Math.max(
    blackPoint + 25,
    percentile(0.95 - strength * 0.22)
  );
  const gamma = 1 + strength * 0.85;
  const whiteClip = 245 - strength * 45;
  const hardThreshold = contrast >= 85 ? 165 : null;

  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    let v = ((gray[p] - blackPoint) / (whitePoint - blackPoint)) * 255;
    if (v >= whiteClip) v = 255;
    else if (v <= 0) v = 0;
    else v = Math.pow(v / 255, gamma) * 255;

    if (hardThreshold !== null) {
      v = v < hardThreshold ? 0 : 255;
    }

    const byte = Math.round(v);
    data[i] = byte;
    data[i + 1] = byte;
    data[i + 2] = byte;
    data[i + 3] = 255;
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

/**
 * Attempts OCR via the browser's built-in TextDetector API (when available).
 */
async function tryNativeTextDetector(canvas: HTMLCanvasElement): Promise<string | null> {
  if (!hasNativeTextDetector()) return null;
  try {
    const Detector = (window as WindowWithTextDetector).TextDetector!;
    const detector = new Detector();
    const detections = await detector.detect(canvas);
    const lines = detections
      .map((d) => (d.rawValue ?? "").trim())
      .filter(Boolean);
    if (lines.length === 0) return null;
    return formatSentenceSpacing(lines.join(" "));
  } catch {
    return null;
  }
}

function isNoiseWord(
  text: string,
  confidence: number,
  bbox?: { x0: number; y0: number; x1: number; y1: number },
  imageWidth?: number
): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (/^[|¦!¡\[\]{}_~`^\\]+$/.test(trimmed)) return true;
  if (trimmed.length === 1 && !/[a-zA-Z0-9\u0900-\u097F]/.test(trimmed) && confidence < 60) {
    return true;
  }

  if (bbox && imageWidth && imageWidth > 0) {
    const nearLeftEdge = bbox.x0 < imageWidth * 0.04;
    const nearRightEdge = bbox.x1 > imageWidth * 0.96;
    if ((nearLeftEdge || nearRightEdge) && confidence < 45 && trimmed.length <= 2) {
      return true;
    }
  }

  return false;
}

function formatSentenceSpacing(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?%])/g, "$1")
    .replace(/([(\[{])\s+/g, "$1")
    .replace(/\s+([)\]}])/g, "$1")
    .replace(/^[|¦\s]+/, "")
    .replace(/[|¦\s]+$/, "")
    .trim();
}

const LIST_ITEM_RE = /^(?:[•●◦▪▸\-–—*]|\d{1,3}[.)]|[a-zA-Z][.)])\s+/;

function extractFormattedFromBlocks(
  blocks: NonNullable<Tesseract.Page["blocks"]>,
  imageWidth: number
): { text: string; words: OcrWordInfo[] } {
  const formattedParagraphs: string[] = [];
  const collectedWords: OcrWordInfo[] = [];

  for (const block of blocks) {
    for (const paragraph of block.paragraphs ?? []) {
      const cleanedLines: string[] = [];

      for (const line of paragraph.lines ?? []) {
        const words: string[] = [];

        for (const word of line.words ?? []) {
          const cleaned = word.text
            .replace(/^[|¦]+/, "")
            .replace(/[|¦]+$/, "")
            .trim();

          if (isNoiseWord(cleaned, word.confidence, word.bbox, imageWidth)) {
            continue;
          }

          words.push(cleaned);
          collectedWords.push({
            text: cleaned,
            confidence: Math.round(word.confidence),
          });
        }

        const lineText = formatSentenceSpacing(words.join(" "));
        if (lineText) cleanedLines.push(lineText);
      }

      if (cleanedLines.length === 0) continue;

      let buffer = cleanedLines[0];
      for (let i = 1; i < cleanedLines.length; i++) {
        const curr = cleanedLines[i];
        if (LIST_ITEM_RE.test(curr)) {
          formattedParagraphs.push(formatSentenceSpacing(buffer));
          buffer = curr;
        } else if (/[a-zA-Z]-$/.test(buffer) && /^[a-z]/.test(curr)) {
          buffer = buffer.slice(0, -1) + curr;
        } else {
          buffer += ` ${curr}`;
        }
      }

      if (buffer) formattedParagraphs.push(formatSentenceSpacing(buffer));
    }
  }

  return {
    text: formattedParagraphs.filter(Boolean).join("\n\n").trim(),
    words: collectedWords,
  };
}

function mapModeToPsm(mode: OcrMode): PSM {
  switch (mode) {
    case "auto":
      return PSM.AUTO;
    case "sparse":
      return PSM.SPARSE_TEXT;
    case "block":
    default:
      return PSM.SINGLE_BLOCK;
  }
}

export interface OcrResult {
  pages: ParsedPage[];
  confidence: number;
  engine: "native" | "tesseract";
}

export async function ocrImage(
  file: File,
  onProgress?: (progress: ParseProgress) => void,
  settings?: Partial<OcrSettings>
): Promise<OcrResult> {
  const language: OcrLanguage = settings?.language ?? DEFAULT_OCR_SETTINGS.language;
  const mode: OcrMode = settings?.mode ?? DEFAULT_OCR_SETTINGS.mode;
  const contrast = settings?.contrast ?? DEFAULT_OCR_SETTINGS.contrast;
  const rotation = settings?.rotation ?? DEFAULT_OCR_SETTINGS.rotation;
  const crop = settings?.crop ?? DEFAULT_OCR_SETTINGS.crop;

  onProgress?.({ status: "Preparing image…", progress: 10 });

  const img = await loadImageFromFile(file);
  const canvas = renderPreprocessedCanvas(img, {
    rotation,
    crop,
    contrast,
    maxWidth: 2400,
    minWidth: 1600,
    padding: 28,
  });

  // Phase 1: Try browser-native TextDetector first when available
  if (language === "eng" && hasNativeTextDetector()) {
    onProgress?.({ status: "Checking device text detector…", progress: 18 });
    const nativeText = await tryNativeTextDetector(canvas);
    if (nativeText) {
      const chunks =
        nativeText.match(new RegExp(`(.|[\\r\\n]){1,${CHUNK_SIZE}}`, "g")) || [nativeText];
      return {
        pages: chunks.map((text, index) => ({
          page: index + 1,
          text: text.trim(),
        })),
        confidence: 90,
        engine: "native",
      };
    }
  }

  const blob = await new Promise<Blob>((resolve) => {
    canvas.toBlob((b) => resolve(b ?? file), "image/png", 1);
  });

  onProgress?.({ status: "Initializing OCR engine…", progress: 22 });

  const worker = await createWorker(language, 1, {
    logger: (m) => {
      if (m.status === "recognizing text" && typeof m.progress === "number") {
        const pct = Math.round(25 + m.progress * 70);
        onProgress?.({
          status: `Recognizing text… ${Math.round(m.progress * 100)}%`,
          progress: pct,
        });
      } else if (m.status) {
        onProgress?.({ status: m.status, progress: 24 });
      }
    },
  });

  try {
    await worker.setParameters({
      tessedit_pageseg_mode: mapModeToPsm(mode),
      preserve_interword_spaces: "0",
      user_defined_dpi: "300",
    });

    const { data } = await worker.recognize(blob, {}, { blocks: true, text: true });

    let formatted = "";
    let ocrWords: OcrWordInfo[] = [];

    if (data.blocks && data.blocks.length > 0) {
      const extracted = extractFormattedFromBlocks(data.blocks, canvas.width);
      formatted = extracted.text;
      ocrWords = extracted.words;
    } else {
      formatted = formatSentenceSpacing(data.text.replace(/[|¦]+/g, ""));
    }

    if (!formatted) {
      return { pages: [], confidence: 0, engine: "tesseract" };
    }

    const chunks =
      formatted.match(new RegExp(`(.|[\\r\\n]){1,${CHUNK_SIZE}}`, "g")) || [formatted];

    return {
      pages: chunks.map((text, index) => ({
        page: index + 1,
        text: text.trim(),
        ocrWords: chunks.length === 1 ? ocrWords : undefined,
      })),
      confidence: typeof data.confidence === "number" ? data.confidence : 0,
      engine: "tesseract",
    };
  } finally {
    await worker.terminate();
  }
}
