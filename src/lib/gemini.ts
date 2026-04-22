/**
 * Gemini AI Client — server-side ONLY
 *
 * ⚠️  SECURITY: Uses GEMINI_API_KEY. Never import from client components.
 *     Only import from API routes (app/api/**) or server components.
 *
 * Model: gemini-1.5-flash  (fast, cost-effective, 1M token context)
 */

import { GoogleGenerativeAI } from "@google/generative-ai";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface FlashcardPair {
  question: string;
  answer: string;
}

// ─── Client (lazy singleton) ──────────────────────────────────────────────────

function getModel() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set. Add it to your .env.local file.");
  }
  const genAI = new GoogleGenerativeAI(apiKey);
  return genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
}

// ─── Retry Helper ─────────────────────────────────────────────────────────────

async function withRetry<T>(
  operation: () => Promise<T>,
  maxRetries = 3,
  baseDelayMs = 2000
): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await operation();
    } catch (err: any) {
      attempt++;
      if (attempt > maxRetries) {
        throw err;
      }
      
      const msg = err.message || "";
      // Retry on 503 Service Unavailable, 429 Too Many Requests, or network fetch failures
      const isRetryable = msg.includes("503") || msg.includes("429") || msg.includes("fetch failed") || msg.includes("unavailable");
      
      if (!isRetryable) {
        throw err;
      }
      
      const delay = baseDelayMs * Math.pow(2, attempt - 1) + Math.random() * 1000;
      console.warn(`[gemini] ⚠️ Transient API error. Retrying attempt ${attempt}/${maxRetries} in ${Math.round(delay)}ms...`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

// ─── JSON Extraction ──────────────────────────────────────────────────────────

function extractJsonArray(raw: string): FlashcardPair[] {
  let cleaned = raw.trim();

  // Strip markdown code fences (```json ... ``` or ``` ... ```)
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  } else {
    // Also handle when Gemini only opens the fence but doesn't close it
    cleaned = cleaned
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```\s*$/i, "")
      .trim();
  }

  // Isolate the JSON array by finding first [ and last ]
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start === -1 || end === -1) {
    throw new SyntaxError(`No JSON array found. Raw response: ${raw.slice(0, 200)}`);
  }

  const parsed = JSON.parse(cleaned.slice(start, end + 1)) as unknown[];

  if (!Array.isArray(parsed)) throw new TypeError("Parsed value is not an array");

  return parsed
    .filter(
      (item): item is FlashcardPair =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as Record<string, unknown>).question === "string" &&
        typeof (item as Record<string, unknown>).answer === "string" &&
        ((item as FlashcardPair).question.trim().length > 10) &&
        ((item as FlashcardPair).answer.trim().length > 10)
    )
    .map((item) => ({
      question: item.question.trim(),
      answer: item.answer.trim(),
    }));
}

// ─── Main Export ──────────────────────────────────────────────────────────────

/**
 * Generates flashcard question/answer pairs grounded in the given text chunk.
 *
 * Uses a single-turn prompt (no systemInstruction) so the entire context
 * including the PDF text is in one message — this maximises grounding.
 */
export async function generateFlashcards(
  textChunk: string,
  deckTitle: string,
  quantity: number = 10
): Promise<FlashcardPair[]> {

  // ── Diagnostic guards ────────────────────────────────────────────────────────
  console.log(`[gemini] Received text chunk — length: ${textChunk?.length ?? 0} chars. Requesting ${quantity} cards.`);
  console.log(`[gemini] Text sample (first 200): ${textChunk?.slice(0, 200)}`);

  if (!textChunk || textChunk.trim().length < 100) {
    console.error("[gemini] ✗ Text chunk too short or empty — skipping");
    return [];
  }

  // ── Build prompt — single-turn, no systemInstruction ────────────────────────
  // Using systemInstruction + contents separately can cause Gemini to treat
  // the user text as a "topic" rather than ground-truth material to read from.
  // A single combined prompt forces it to read the actual content.
  const prompt = `You are a world-class, master teacher creating a highly effective flashcard deck for a student studying "${deckTitle}".
Your goal is to ensure the student achieves true mastery, not just shallow memorization.

Below is the EXACT study material. You must base ALL flashcards ONLY on this text.
Do NOT use any outside knowledge. Do NOT hallucinate facts not present in the material.

===BEGIN STUDY MATERIAL===
${textChunk}
===END STUDY MATERIAL===

RULES FOR GREAT FLASHCARDS:
1. COMPREHENSIVE INGESTION: Do not be lazy. You must extract deep knowledge. Create cards that cover:
   - Key concepts & core principles
   - Precise definitions
   - Relationships (how X relates to Y)
   - Edge cases & exceptions (when does the rule NOT apply?)
   - Worked examples & practical applications (if present in the text)
2. PEDAGOGICAL QUALITY: Cards must feel like they were written by an expert teacher. Questions should test understanding, synthesis, and application, not just rote word recognition.
3. GROUNDING: Every question MUST come directly from the material above. Every answer MUST be strictly supported by the material above.
4. QUANTITY: Generate exactly ${quantity} high-quality flashcards from this specific chunk of material. Do not leave out important details.
5. CONSTRAINTS: 
   - NEVER create yes/no questions.
   - NEVER put the answer or a massive hint inside the question.
   - Keep answers concise but complete (ideal for active recall).

Return ONLY a raw JSON array with NO markdown, NO code fences, NO explanation.
Start your response with [ and end with ].

Example format:
[
  {"question": "What is the core principle of X?", "answer": "X is defined by Y because Z."},
  {"question": "In what edge case does the rule of A fail to apply?", "answer": "The rule of A fails when B occurs, because..."},
  {"question": "Given the example of C, how do we calculate D?", "answer": "First step is E, then F, resulting in D."}
]`;

  const model = getModel();

  // ── First attempt ────────────────────────────────────────────────────────────
  let responseText: string;
  try {
    const result = await withRetry(() => model.generateContent(prompt));
    responseText = result.response.text();
    console.log(`[gemini] Raw response (first 300): ${responseText.slice(0, 300)}`);
  } catch (err) {
    throw new Error(`Gemini API call failed: ${(err as Error).message}`);
  }

  // ── First parse attempt ──────────────────────────────────────────────────────
  try {
    const cards = extractJsonArray(responseText);
    console.log(`[gemini] ✓ Parsed ${cards.length} valid cards`);
    return cards;
  } catch (parseErr) {
    console.warn(`[gemini] First JSON parse failed: ${(parseErr as Error).message} — retrying...`);
  }

  // ── Retry with stricter prompt ───────────────────────────────────────────────
  try {
    const retryPrompt = `${prompt}

CRITICAL: Your previous response was not valid JSON. 
Return ONLY the raw JSON array. Start with [ and end with ]. Nothing else.`;

    const retryResult = await withRetry(() => model.generateContent(retryPrompt));
    const retryText = retryResult.response.text();
    console.log(`[gemini] Retry raw response (first 300): ${retryText.slice(0, 300)}`);

    const cards = extractJsonArray(retryText);
    console.log(`[gemini] ✓ Retry parsed ${cards.length} valid cards`);
    return cards;
  } catch (retryErr) {
    throw new Error(`Gemini returned invalid JSON after retry: ${(retryErr as Error).message}`);
  }
}

/**
 * Generates a comprehensive study guide based on the entire PDF content.
 * Returns markdown formatted text.
 */
export async function generateStudyGuide(
  fullText: string,
  deckTitle: string
): Promise<string> {
  console.log(`[gemini] Generating study guide for "${deckTitle}" — text length: ${fullText?.length ?? 0} chars`);

  if (!fullText || fullText.trim().length < 100) {
    console.error("[gemini] ✗ Text too short for study guide");
    return "The provided document is too short or contains no readable text to generate a study guide.";
  }

  // We truncate if the text is ridiculously long, but Gemini 1.5 Flash handles 1M tokens.
  const prompt = `You are an expert tutor and summariser. Create a comprehensive, well-structured Study Guide based ONLY on the following text: "${deckTitle}".

===BEGIN STUDY MATERIAL===
${fullText.slice(0, 500000)} // Ensure we don't blow up memory completely, though 1M is supported
===END STUDY MATERIAL===

Format the output in beautiful, standard Markdown. Include:
1. An Executive Summary (1-2 paragraphs)
2. Core Concepts & Definitions
3. Key Principles or Mechanisms
4. Important Examples or Case Studies (if present)
5. A quick review or summary checklist at the end.

Use headings (##, ###), bullet points, and bold text for emphasis.
Do NOT include any external information. Make it engaging, readable, and highly educational.`;

  const model = getModel();

  try {
    const result = await withRetry(() => model.generateContent(prompt));
    const responseText = result.response.text();
    console.log(`[gemini] ✓ Study guide generated successfully (${responseText.length} chars)`);
    return responseText;
  } catch (err) {
    console.error(`[gemini] ✗ Study guide generation failed:`, err);
    throw new Error(`Gemini API call failed: ${(err as Error).message}`);
  }
}
