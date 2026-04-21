/**
 * Gemini AI Client — server-side ONLY
 *
 * ⚠️  SECURITY: This module uses GEMINI_API_KEY, a server-side secret.
 *     It must NEVER be imported from client components or exposed to the browser.
 *     Only import this from API routes (app/api/**) or server components.
 *
 * Model: gemini-1.5-flash  (fast, cost-effective, 1M token context)
 */

import { GoogleGenerativeAI, GenerativeModel } from "@google/generative-ai";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface FlashcardPair {
  question: string;
  answer: string;
}

// ─── System Prompt ────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are an expert teacher and educational content creator. 
Your job is to create high-quality flashcards from study material.

Rules for creating flashcards:
1. Create between 8-15 cards per chunk of text
2. Cover key concepts, definitions, relationships, and examples
3. Questions must be specific and unambiguous
4. Answers must be concise but complete (2-4 sentences max)
5. Include: concept cards, definition cards, relationship cards, edge cases
6. NEVER create yes/no questions
7. NEVER put the answer inside the question
8. Write like a great teacher, not a bot scraping text
9. Cover the material comprehensively

Return ONLY a valid JSON array. No markdown, no explanation. Format:
[
  { "question": "...", "answer": "..." },
  { "question": "...", "answer": "..." }
]`;

// ─── Client Initialization ────────────────────────────────────────────────────

function getGeminiModel(): GenerativeModel {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not set. Add it to your .env.local file."
    );
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  return genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
}

// ─── JSON Extraction Helper ───────────────────────────────────────────────────

/**
 * Robustly extracts a JSON array from Gemini's response text.
 * Handles cases where Gemini wraps JSON in markdown code fences.
 */
function extractJsonArray(raw: string): FlashcardPair[] {
  // Strip markdown code fences if present (```json ... ``` or ``` ... ```)
  let cleaned = raw.trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }

  // Find the first '[' and last ']' to isolate the array
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start === -1 || end === -1) {
    throw new SyntaxError("No JSON array found in Gemini response");
  }

  const jsonStr = cleaned.slice(start, end + 1);
  const parsed = JSON.parse(jsonStr) as unknown[];

  // Validate structure
  if (!Array.isArray(parsed)) {
    throw new TypeError("Parsed value is not an array");
  }

  return parsed
    .filter(
      (item): item is FlashcardPair =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as Record<string, unknown>).question === "string" &&
        typeof (item as Record<string, unknown>).answer === "string"
    )
    .map((item) => ({
      question: item.question.trim(),
      answer: item.answer.trim(),
    }));
}

// ─── Main Export ──────────────────────────────────────────────────────────────

/**
 * Generates flashcard question/answer pairs from a chunk of study text.
 *
 * @param textChunk  - A ~800-word portion of the source material
 * @param deckTitle  - The title of the deck (used for context in the prompt)
 * @returns          - Array of { question, answer } pairs
 *
 * Retry policy: on JSON parse failure, retries once with a stricter prompt.
 */
export async function generateFlashcards(
  textChunk: string,
  deckTitle: string
): Promise<FlashcardPair[]> {
  const model = getGeminiModel();

  const userPrompt = `Deck topic: "${deckTitle}"

Study material:
---
${textChunk}
---

Generate flashcards strictly following the rules above.`;

  // ── First attempt ──────────────────────────────────────────────────────────
  let responseText: string;
  try {
    const result = await model.generateContent({
      systemInstruction: SYSTEM_PROMPT,
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
    });
    responseText = result.response.text();
  } catch (err) {
    throw new Error(`Gemini API call failed: ${(err as Error).message}`);
  }

  // ── First parse attempt ────────────────────────────────────────────────────
  try {
    return extractJsonArray(responseText);
  } catch {
    console.warn(
      "[gemini] First JSON parse failed — retrying with stricter prompt..."
    );
  }

  // ── Retry with stricter prompt ─────────────────────────────────────────────
  try {
    const retryPrompt = `${userPrompt}

IMPORTANT: Your last response was not valid JSON. 
Return ONLY the raw JSON array, no text before or after it, no markdown fences.
Start your response with [ and end it with ]`;

    const retryResult = await model.generateContent({
      systemInstruction: SYSTEM_PROMPT,
      contents: [{ role: "user", parts: [{ text: retryPrompt }] }],
    });
    const retryText = retryResult.response.text();
    return extractJsonArray(retryText);
  } catch (retryErr) {
    throw new Error(
      `Gemini returned invalid JSON after retry: ${(retryErr as Error).message}`
    );
  }
}
