import { ParseProgress, ParsedPage } from "@/types";
import mammoth from "mammoth";

const CHUNK_SIZE = 1500;

export async function parseDocx(
  file: File,
  onProgress?: (progress: ParseProgress) => void
): Promise<ParsedPage[]> {
  onProgress?.({ status: "Reading DOCX file…", progress: 25 });

  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });

  onProgress?.({ status: "Formatting text…", progress: 85 });

  const raw = result.value.trim();
  if (!raw) return [];

  const chunks = raw.match(new RegExp(`(.|[\\r\\n]){1,${CHUNK_SIZE}}`, "g")) || [raw];

  onProgress?.({ status: "Done", progress: 100 });

  return chunks.map((text, index) => ({
    page: index + 1,
    text: text.trim(),
  }));
}
