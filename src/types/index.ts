/**
 * Shared TypeScript types for the Flashcard Engine
 *
 * These types mirror the Prisma schema models and are safe to import
 * in both server components and client components (no server-only imports here).
 */

import { CardStatus } from "@prisma/client";

// Re-export Prisma enum so UI code doesn't need to import from @prisma/client
export { CardStatus };

// ─── Database Entity Types ────────────────────────────────────────────────────

export interface Deck {
  id: string;
  title: string;
  description?: string | null;
  sourceFile?: string | null;
  userId: string;
  totalCards: number;
  masteredCards: number;
  createdAt: Date;
  updatedAt: Date;
}

/** Deck with computed fields returned by GET /api/decks */
export interface DeckWithStats extends Deck {
  cardsDueToday: number;
}

export interface Card {
  id: string;
  deckId: string;
  question: string;
  answer: string;
  /** SM-2 ease factor (default: 2.5) */
  easinessFactor: number;
  /** SM-2 interval in days */
  interval: number;
  /** SM-2 repetition count */
  repetitions: number;
  /** Next scheduled review date */
  nextReviewDate: Date;
  lastReviewedAt?: Date | null;
  status: CardStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface StudySession {
  id: string;
  userId: string;
  deckId: string;
  cardsReviewed: number;
  correctCount: number;
  duration: number; // in seconds
  createdAt: Date;
}

// ─── API Request / Response Types ─────────────────────────────────────────────

export interface UploadResponse {
  success: boolean;
  deckId: string;
  title: string;
  sourceFile: string;
  chunkCount: number;
  estimatedCards: number;
  message: string;
}

export interface CreateDeckRequest {
  title: string;
  description?: string;
}

export interface UpdateDeckRequest {
  title?: string;
  description?: string;
}

export interface UpdateCardRequest {
  question?: string;
  answer?: string;
}

export interface GenerateCardsRequest {
  deckId: string;
  textChunks: string[];
  deckTitle: string;
}

export interface GenerateCardsResponse {
  success: boolean;
  cardCount: number;
  cards: Card[];
}

export interface StudyReviewRequest {
  cardId: string;
  /** SM-2 quality grade (0–5) */
  quality: 0 | 1 | 2 | 3 | 4 | 5;
}

// ─── UI / Component Types ─────────────────────────────────────────────────────

export type StudyGrade = 0 | 1 | 2 | 3 | 4 | 5;

export interface StudyCardState {
  card: Card;
  isFlipped: boolean;
  grade?: StudyGrade;
}

export interface ProgressStats {
  total: number;
  studied: number;
  correct: number;
  percentComplete: number;
}

/** Grade labels shown in StudyControls component */
export const GRADE_CONFIG: { grade: StudyGrade; label: string; description: string }[] = [
  { grade: 0, label: "Again", description: "Complete blackout" },
  { grade: 2, label: "Hard",  description: "Correct with difficulty" },
  { grade: 3, label: "Good",  description: "Correct with some effort" },
  { grade: 5, label: "Easy",  description: "Perfect recall" },
];
