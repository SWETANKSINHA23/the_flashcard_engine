import prisma from "@/lib/prisma";
import { generateFlashcards, FlashcardPair } from "@/lib/gemini";

function deduplicateCards(cards: FlashcardPair[]): FlashcardPair[] {
  const seen = new Set<string>();
  return cards.filter((card) => {
    const key = card.question.toLowerCase().replace(/\s+/g, " ").trim().slice(0, 60);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export async function generateAndSaveFlashcards(deckId: string, chunks: string[], deckTitle: string, targetCardCount: number = 20) {
  console.log(`[generate] Received ${chunks.length} chunk(s) for deck "${deckTitle}" (${deckId}). Target cards: ${targetCardCount}`);

  const allPairs: FlashcardPair[] = [];
  const cardsPerChunk = Math.ceil(targetCardCount / chunks.length);

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    console.log(`[generate] Processing chunk ${i + 1} of ${chunks.length} (${chunk.split(" ").length} words)`);

    try {
      const pairs = await generateFlashcards(chunk, deckTitle, cardsPerChunk);
      if (pairs && pairs.length > 0) {
        allPairs.push(...pairs);
        console.log(`[generate] ✓ Chunk ${i + 1} → ${pairs.length} cards`);
      } else {
        console.warn(`[generate] ✗ Chunk ${i + 1} returned 0 cards`);
      }
    } catch (err) {
      console.error(`[generate] ✗ Chunk ${i + 1} failed:`, (err as Error).message);
    }

    if (i < chunks.length - 1) {
      // Delay to respect the 15 RPM Free Tier limit (4 seconds per request)
      await new Promise((resolve) => setTimeout(resolve, 4000));
    }
  }

  console.log(`[generate] Total cards generated across all chunks: ${allPairs.length}`);

  if (allPairs.length === 0) {
    console.error("[generate] No cards generated. Check GEMINI_API_KEY and Gemini quota.");
    return { success: false, error: "No cards generated" };
  }

  const uniqueCards = deduplicateCards(allPairs);
  const finalCards = uniqueCards.slice(0, targetCardCount);
  console.log(`[generate] Deduplication & Slicing: ${allPairs.length} → ${finalCards.length} final cards`);

  try {
    await prisma.$transaction([
      prisma.card.createMany({
        data: finalCards.map((card) => ({
          deckId,
          question: card.question,
          answer: card.answer,
        })),
        skipDuplicates: true,
      }),
      prisma.deck.update({
        where: { id: deckId },
        data: { totalCards: finalCards.length },
      }),
    ]);
    console.log(`[generate] ✅ Saved ${finalCards.length} cards to DB for deck ${deckId}`);
    return { success: true, cardCount: finalCards.length };
  } catch (err) {
    console.error("[generate] DB write failed:", err);
    return { success: false, error: "Database write failed" };
  }
}
