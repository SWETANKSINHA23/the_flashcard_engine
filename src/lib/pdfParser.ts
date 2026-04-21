/**
 * PDF Parser + Text Chunker
 *
 * parsePDF(buffer)  — extracts raw text from a PDF Buffer using pdf-parse
 * chunkText(text)   — splits text into ~600-word overlapping chunks
 *
 * Uses pdf-parse v1.1.1 (pinned in package.json).
 * Listed in experimental.serverComponentsExternalPackages in next.config.mjs
 * so Next.js skips webpack bundling and uses the raw Node.js require().
 */

// eslint-disable-next-line @typescript-eslint/no-require-imports
const pdfParse = require("pdf-parse");

// ─── PDF Extraction ───────────────────────────────────────────────────────────

/**
 * Extracts and cleans plain text from a PDF Buffer.
 * Throws on failure — callers must catch.
 */
export async function parsePDF(buffer: Buffer): Promise<string> {
  try {
    // pdfParse(buffer) is the v1.1.1 API — returns { text, numpages, info }
    const data = await pdfParse(buffer);
    const raw: string = data.text ?? "";

    if (!raw || raw.trim().length === 0) {
      throw new Error("PDF parsing returned empty text — file may be image-only or encrypted");
    }

    // Normalise whitespace while preserving paragraph structure
    const cleaned = raw
      .replace(/\r\n/g, "\n")          // normalise line endings
      .replace(/\n{3,}/g, "\n\n")      // max 2 consecutive newlines
      .replace(/[^\S\n]{2,}/g, " ")    // collapse horizontal whitespace
      .trim();

    console.log(`[pdfParser] ✓ Parsed ${data.numpages} page(s), extracted ${cleaned.length} chars`);
    return cleaned;

  } catch (err) {
    console.error("[pdfParser] ✗ Parse failed:", err);
    throw new Error(`Failed to extract text from PDF: ${(err as Error).message}`);
  }
}

// ─── Text Chunking ────────────────────────────────────────────────────────────

/** Words per chunk (lower = more focused context for Gemini) */
const CHUNK_SIZE = 600;
/** Word overlap between consecutive chunks for context continuity */
const CHUNK_OVERLAP = 50;
/** Minimum characters for a chunk to be worth sending to Gemini */
const MIN_CHUNK_CHARS = 150;

/**
 * Splits text into overlapping word-based chunks.
 * Simple sliding window — no sentence boundary hunting that could loop.
 */
export function chunkText(text: string): string[] {
  if (!text || text.trim().length === 0) {
    console.warn("[pdfParser] chunkText received empty text");
    return [];
  }

  const words = text.split(/\s+/).filter((w) => w.length > 0);
  console.log(`[pdfParser] chunkText: ${words.length} words to split`);

  if (words.length === 0) return [];

  // Short PDFs: return as a single chunk
  if (words.length <= CHUNK_SIZE) {
    const single = words.join(" ");
    const result = single.length >= MIN_CHUNK_CHARS ? [single] : [];
    console.log(`[pdfParser] Short text → ${result.length} chunk(s)`);
    return result;
  }

  const chunks: string[] = [];
  const step = CHUNK_SIZE - CHUNK_OVERLAP; // advance by this many words each iteration

  for (let start = 0; start < words.length; start += step) {
    const slice = words.slice(start, start + CHUNK_SIZE).join(" ");
    if (slice.length >= MIN_CHUNK_CHARS) {
      chunks.push(slice);
    }
  }

  console.log(`[pdfParser] Chunked into ${chunks.length} piece(s) (step=${step}, overlap=${CHUNK_OVERLAP})`);
  return chunks;
}
