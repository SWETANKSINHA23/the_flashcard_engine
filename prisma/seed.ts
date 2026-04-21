import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

/**
 * Seed script — creates initial demo data for development.
 *
 * Run with:
 *   npx prisma db seed
 *
 * Configured via migrations.seed in prisma.config.ts (Prisma 7).
 */

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://postgres@localhost:5432/flashcard_engine";

const adapter = new PrismaPg({ connectionString: DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("🌱 Starting database seed...");

  // ─── Demo User ──────────────────────────────────────────────────────────────
  const demoUser = await prisma.user.upsert({
    where: { email: "demo@flashcard.app" },
    update: {},
    create: {
      id: "demo-user-001",
      email: "demo@flashcard.app",
      name: "Demo User",
    },
  });

  console.log(`✅ Upserted demo user: ${demoUser.email} (id: ${demoUser.id})`);

  // ─── Demo Deck ──────────────────────────────────────────────────────────────
  const demoDeck = await prisma.deck.upsert({
    where: { id: "demo-deck-001" },
    update: {},
    create: {
      id: "demo-deck-001",
      title: "Introduction to Computer Science",
      description: "A sample deck covering CS fundamentals",
      userId: demoUser.id,
      totalCards: 3,
    },
  });

  console.log(`✅ Upserted demo deck: "${demoDeck.title}" (id: ${demoDeck.id})`);

  // ─── Demo Cards ─────────────────────────────────────────────────────────────
  const cards = [
    {
      id: "demo-card-001",
      question: "What is a binary search tree?",
      answer:
        "A binary search tree is a node-based data structure where each node has at most two children. The left subtree contains only nodes with keys less than the parent, and the right subtree only nodes with keys greater than the parent.",
      deckId: demoDeck.id,
    },
    {
      id: "demo-card-002",
      question: "What is Big O notation?",
      answer:
        "Big O notation describes the upper bound of an algorithm's time or space complexity in terms of input size (n). It expresses the worst-case growth rate, e.g. O(n), O(log n), O(n²).",
      deckId: demoDeck.id,
    },
    {
      id: "demo-card-003",
      question: "What is the difference between a stack and a queue?",
      answer:
        "A stack follows LIFO (Last In, First Out) — the last element added is the first removed. A queue follows FIFO (First In, First Out) — the first element added is the first removed.",
      deckId: demoDeck.id,
    },
  ];

  for (const card of cards) {
    const created = await prisma.card.upsert({
      where: { id: card.id },
      update: {},
      create: card,
    });
    console.log(`  📇 Upserted card: "${created.question.slice(0, 50)}..."`);
  }

  console.log("\n🎉 Seed completed successfully!");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
