"use client";

import { ParseProgress, ParsedPage } from "@/types";
import * as pdfjsLib from "pdfjs-dist";

pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.js";

interface PdfTextItem {
  str: string;
  hasEOL?: boolean;
  transform?: number[];
  height?: number;
}

function isPdfTextItem(item: unknown): item is PdfTextItem {
  return (
    typeof item === "object" &&
    item !== null &&
    "str" in item &&
    typeof (item as { str: unknown }).str === "string"
  );
}

const LIST_ITEM_RE = /^(?:[•●◦▪▸\-–—*]|\d{1,3}[.)]|[a-zA-Z][.)])\s+/;

function formatLineSpacing(line: string): string {
  return line
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?%])/g, "$1")
    .replace(/([(\[{])\s+/g, "$1")
    .replace(/\s+([)\]}])/g, "$1")
    .trim();
}

function reconstructPageText(items: unknown[]): string {
  const lines: { text: string; y: number; height: number }[] = [];

  let currentText = "";
  let currentY: number | null = null;
  let currentHeight = 12;

  const pushLine = () => {
    const cleaned = formatLineSpacing(currentText);
    if (cleaned) {
      lines.push({
        text: cleaned,
        y: currentY ?? 0,
        height: currentHeight || 12,
      });
    }
    currentText = "";
  };

  for (const rawItem of items) {
    if (!isPdfTextItem(rawItem)) continue;

    const str = rawItem.str;
    const y: number | null = Array.isArray(rawItem.transform)
      ? rawItem.transform[5]
      : currentY;
    const height: number =
      typeof rawItem.height === "number" && rawItem.height > 0
        ? rawItem.height
        : Array.isArray(rawItem.transform) && Math.abs(rawItem.transform[3]) > 0
          ? Math.abs(rawItem.transform[3])
          : currentHeight;

    // Detect new visual line by Y coordinate change
    if (
      currentY !== null &&
      y !== null &&
      Math.abs(y - currentY) > Math.max(height, currentHeight) * 0.45
    ) {
      pushLine();
    }

    if (currentText && str && !currentText.endsWith(" ") && !str.startsWith(" ")) {
      currentText += " ";
    }
    currentText += str;

    if (y !== null) currentY = y;
    currentHeight = height;

    if (rawItem.hasEOL) {
      pushLine();
    }
  }

  pushLine();

  if (lines.length === 0) return "";

  // Estimate baseline line spacing from consecutive lines
  const gaps: number[] = [];
  for (let i = 1; i < lines.length; i++) {
    const gap = Math.abs(lines[i - 1].y - lines[i].y);
    if (gap > 1 && gap < lines[i].height * 4) {
      gaps.push(gap);
    }
  }
  gaps.sort((a, b) => a - b);
  const medianGap = gaps.length > 0 ? gaps[Math.floor(gaps.length / 2)] : 14;

  // Merge lines into readable paragraphs
  const paragraphs: string[] = [];
  let buffer = lines[0].text;

  for (let i = 1; i < lines.length; i++) {
    const prev = lines[i - 1];
    const curr = lines[i];
    const gap = Math.abs(prev.y - curr.y);

    const isLargeGap = gap > medianGap * 1.4;
    const isListItem = LIST_ITEM_RE.test(curr.text);
    const prevEndsSentence = /[.!?:]["')\]”’]*$/.test(prev.text);
    const isHeadingTransition = Math.abs(prev.height - curr.height) > Math.min(prev.height, curr.height) * 0.2;

    if (isLargeGap || isListItem || isHeadingTransition) {
      paragraphs.push(buffer);
      buffer = curr.text;
    } else if (/[a-zA-Z]-$/.test(buffer) && /^[a-z]/.test(curr.text)) {
      // Join hyphenated line break: "ex-" + "ample" -> "example"
      buffer = buffer.slice(0, -1) + curr.text;
    } else if (prevEndsSentence && prev.text.length < 70 && curr.text.length > 0 && /^[A-Z]/.test(curr.text)) {
      paragraphs.push(buffer);
      buffer = curr.text;
    } else {
      buffer += ` ${curr.text}`;
    }
  }

  if (buffer) {
    paragraphs.push(buffer);
  }

  return paragraphs
    .map((p) => formatLineSpacing(p))
    .filter(Boolean)
    .join("\n\n")
    .trim();
}

export async function parsePdf(
  file: File,
  onProgress?: (progress: ParseProgress) => void
): Promise<ParsedPage[]> {
  onProgress?.({ status: "Loading PDF…", progress: 5 });

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const total = pdf.numPages;

  const pages: ParsedPage[] = [];

  for (let i = 1; i <= total; i++) {
    onProgress?.({
      status: `Parsing page ${i} of ${total}…`,
      progress: Math.round((i / total) * 100),
    });

    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const text = reconstructPageText(textContent.items);
    pages.push({ page: i, text });
  }

  return pages;
}
