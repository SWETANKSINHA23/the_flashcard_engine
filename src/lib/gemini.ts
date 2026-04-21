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
  return genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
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
  deckTitle: string
): Promise<FlashcardPair[]> {

  // ── Diagnostic guards ────────────────────────────────────────────────────────
  console.log(`[gemini] Received text chunk — length: ${textChunk?.length ?? 0} chars`);
  console.log(`[gemini] Text sample (first 200): ${textChunk?.slice(0, 200)}`);

  if (!textChunk || textChunk.trim().length < 100) {
    console.error("[gemini] ✗ Text chunk too short or empty — skipping");
    return [];
  }

  // ── Build prompt — single-turn, no systemInstruction ────────────────────────
  // Using systemInstruction + contents separately can cause Gemini to treat
  // the user text as a "topic" rather than ground-truth material to read from.
  // A single combined prompt forces it to read the actual content.
  const prompt = `You are an expert teacher creating flashcards for a student studying "${deckTitle}".

Below is the EXACT study material. You must base ALL flashcards ONLY on this text.
Do NOT use any outside knowledge. Do NOT hallucinate facts not present in the material.

===BEGIN STUDY MATERIAL===
${textChunk}
===END STUDY MATERIAL===

RULES:
1. Every question MUST come directly from the material above
2. Every answer MUST be supported by the material above
3. Generate 8 to 12 flashcards from this material
4. Cover key concepts, definitions, processes, and relationships in the text
5. NEVER create yes/no questions
6. NEVER put the answer inside the question
7. Questions must test understanding, not just word recognition

Return ONLY a raw JSON array with NO markdown, NO code fences, NO explanation.
Start your response with [ and end with ].

Example format:
[{"question": "What is X?", "answer": "X is Y because Z."}, {"question": "How does A work?", "answer": "A works by doing B."}]`;

  const model = getModel();

  // ── First attempt ────────────────────────────────────────────────────────────
  let responseText: string;
  try {
    const result = await model.generateContent(prompt);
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

    const retryResult = await model.generateContent(retryPrompt);
    const retryText = retryResult.response.text();
    console.log(`[gemini] Retry raw response (first 300): ${retryText.slice(0, 300)}`);

    const cards = extractJsonArray(retryText);
    console.log(`[gemini] ✓ Retry parsed ${cards.length} valid cards`);
    return cards;
  } catch (retryErr) {
    throw new Error(`Gemini returned invalid JSON after retry: ${(retryErr as Error).message}`);
  }
}
