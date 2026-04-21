/**
 * PDF Parser + Text Chunker
 *
 * parsePDF(buffer)  — extracts raw text from a PDF Buffer using pdf-parse
 * chunkText(text)   — splits text into ~800-word chunks with 100-word overlap,
 *                     always ending at a sentence boundary
 */

// pdf-parse v1.1.1 — CJS module that exports the parse function directly.
// Must use require() (not import) because it reads test fixtures via fs at load time.
// Listed in experimental.serverComponentsExternalPackages in next.config.mjs so
// Next.js skips webpack bundling and uses the raw Node.js require() instead.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const pdfParse = require("pdf-parse") as (
  buffer: Buffer,
  options?: Record<string, unknown>
) => Promise<{ text: string; numpages: number; info: Record<string, unknown> }>;

// ─── Constants ────────────────────────────────────────────────────────────────

/** Target word count per chunk before overlap is applied */
const CHUNK_SIZE_WORDS = 800;

/** Overlap in words between consecutive chunks (soft context window) */
const OVERLAP_WORDS = 100;

/** Minimum chunk size to be worth sending to Gemini (avoids near-empty chunks) */
const MIN_CHUNK_WORDS = 50;

// ─── PDF Extraction ───────────────────────────────────────────────────────────

/**
 * Extracts and normalises plain text from a PDF buffer.
 *
 * @param buffer - The raw PDF file as a Node.js Buffer
 * @returns      - The full extracted text, cleaned of excess whitespace
 */
export async function parsePDF(buffer: Buffer): Promise<string> {
  const data = await pdfParse(buffer, {
    // Disable the test-file auto-loader to avoid file-system side-effects
    // when running inside a Next.js API route
    max: 0,
  });

  // Normalise: collapse runs of whitespace/newlines into single spaces,
  // but preserve paragraph breaks (double newlines → single newline)
  const text = data.text
    .replace(/\r\n/g, "\n")        // normalise line endings
    .replace(/[ \t]+/g, " ")       // collapse horizontal whitespace
    .replace(/\n{3,}/g, "\n\n")    // max 2 consecutive newlines
    .trim();

  return text;
}

// ─── Text Chunking ────────────────────────────────────────────────────────────

/**
 * Splits text into overlapping chunks, each ending on a sentence boundary.
 *
 * Algorithm:
 *  1. Tokenise into words
 *  2. Take the next CHUNK_SIZE_WORDS words
 *  3. Extend forward until we hit a sentence-ending punctuation (. ! ?)
 *     so we never cut a sentence in half
 *  4. The next chunk starts OVERLAP_WORDS before the end of the current chunk
 *     to preserve context continuity
 *
 * @param text - Full extracted PDF text
 * @returns    - Array of text chunks, each ~800 words
 */
export function chunkText(text: string): string[] {
  // Split on whitespace, keeping punctuation attached to words
  const words = text.split(/\s+/).filter((w) => w.length > 0);

  if (words.length <= CHUNK_SIZE_WORDS) {
    // Entire text fits in a single chunk
    return words.length >= MIN_CHUNK_WORDS ? [words.join(" ")] : [];
  }

  const chunks: string[] = [];
  let startIdx = 0;

  while (startIdx < words.length) {
    // Ideal end index (before sentence-boundary search)
    let endIdx = Math.min(startIdx + CHUNK_SIZE_WORDS, words.length - 1);

    // Extend to the next sentence boundary (. ! ? followed by whitespace/end)
    // but cap the search to avoid runaway loops on text without punctuation
    const searchCap = Math.min(endIdx + 60, words.length - 1);
    while (endIdx < searchCap) {
      const word = words[endIdx];
      if (/[.!?]["']?$/.test(word)) break;
      endIdx++;
    }

    // Build the chunk from startIdx..endIdx (inclusive)
    const chunkWords = words.slice(startIdx, endIdx + 1);

    if (chunkWords.length >= MIN_CHUNK_WORDS) {
      chunks.push(chunkWords.join(" "));
    }

    // Next chunk starts OVERLAP_WORDS before the end of this one
    // so models have context about where this chunk came from
    const nextStart = endIdx + 1 - OVERLAP_WORDS;
    startIdx = nextStart > startIdx ? nextStart : endIdx + 1;

    // Safety: if we didn't advance, force forward to prevent infinite loop
    if (startIdx <= endIdx - CHUNK_SIZE_WORDS + 1) {
      startIdx = endIdx + 1;
    }
  }

  return chunks;
}

// ─── Combined Helper ──────────────────────────────────────────────────────────

/**
 * Convenience function: parse a PDF buffer and immediately chunk the text.
 *
 * @param buffer - Raw PDF buffer
 * @returns      - { text, chunks } — the full text and its chunked form
 */
export async function parsePDFAndChunk(
  buffer: Buffer
): Promise<{ text: string; chunks: string[] }> {
  const text = await parsePDF(buffer);
  const chunks = chunkText(text);
  return { text, chunks };
}
