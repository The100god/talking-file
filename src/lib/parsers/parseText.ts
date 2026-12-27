import { ParsedPage } from "@/types";

const CHUNK_SIZE = 1500;

export function parsePlainText(rawText: string): ParsedPage[] {
  const cleaned = rawText.trim();
  if (!cleaned) return [];

  const paragraphs = cleaned.split(/\n\s*\n/);
  const pages: ParsedPage[] = [];
  let buffer = "";
  let pageNumber = 1;

  for (const para of paragraphs) {
    const piece = para.trim();
    if (!piece) continue;

    if (buffer.length > 0 && buffer.length + piece.length + 2 > CHUNK_SIZE) {
      pages.push({ page: pageNumber++, text: buffer });
      buffer = piece;
    } else {
      buffer = buffer ? `${buffer}\n\n${piece}` : piece;
    }
  }

  if (buffer) {
    pages.push({ page: pageNumber, text: buffer });
  }

  return pages;
}

export async function parseTextFile(file: File): Promise<ParsedPage[]> {
  const text = await file.text();
  return parsePlainText(text);
}
