# ⚡ FlashCard Engine

> Turn any PDF into a smart flashcard deck powered by AI and spaced repetition.

![FlashCard Engine](https://img.shields.io/badge/Next.js-14-black?logo=next.js)
![Gemini AI](https://img.shields.io/badge/Gemini-1.5_Flash-blue?logo=google)
![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)
🚀 **Live Demo:** [https://the-flashcard-engine-y4mv.onrender.com](https://the-flashcard-engine-y4mv.onrender.com)

## What it does

1. **Upload a PDF** — drop any lecture notes, textbook chapter, or paper  
2. **AI generates flashcards** — Gemini 1.5 Flash creates high-quality question/answer pairs with full coverage and deduplication  
3. **Spaced repetition schedules review** — the SM-2 algorithm (same as Anki) optimises each card's interval so you never forget

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript 5 |
| Styling | Tailwind CSS + custom CSS tokens |
| UI Components | shadcn/ui |
| Animations | Framer Motion |
| AI | Google Gemini 1.5 Flash (`@google/generative-ai`) |
| ORM | Prisma 7 |
| Database | PostgreSQL (local dev) / Supabase (production) |
| PDF Parsing | `pdf-parse` |
| File Upload | `react-dropzone` |
| Confetti | `canvas-confetti` |

---

## Local Setup

### Prerequisites

- Node.js ≥ 18
- PostgreSQL running locally on port 5432
- A Google Gemini API key ([get one here](https://aistudio.google.com/app/apikey))

### 1. Clone & install

```bash
git clone https://github.com/YOUR_USERNAME/flashcard-engine.git
cd flashcard-engine
npm install
```

### 2. Set up environment variables

Create `.env.local` in the project root:

```env
GEMINI_API_KEY=your_gemini_api_key_here
```

Create `.env` for Prisma's database connection:

```env
# Local PostgreSQL
DATABASE_URL="postgresql://postgres:password@localhost:5432/flashcard_engine"
```

> **Note:** The database URL is read by `prisma.config.ts` — do **not** add it to `schema.prisma`.

### 3. Set up the database

```bash
# Create the DB (if it doesn't exist)
createdb flashcard_engine

# Push the schema
npx prisma db push

# Seed with demo data
npx prisma db seed
```

### 4. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | ✅ | PostgreSQL connection string |
| `GEMINI_API_KEY` | ✅ | Google Gemini API key (server-only, never sent to client) |

> `GEMINI_API_KEY` is accessed exclusively in server-side API routes. It is never exposed to the browser.

---

## Project Structure

```
src/
├── app/
│   ├── page.tsx                    # Landing page
│   ├── dashboard/page.tsx          # Deck list
│   ├── upload/page.tsx             # PDF upload
│   ├── deck/[id]/page.tsx          # Card browser
│   ├── study/[id]/page.tsx         # Study session
│   └── api/
│       ├── upload/route.ts         # PDF → parse → queue generation
│       ├── generate/route.ts       # Gemini card generation (server-only)
│       ├── decks/route.ts          # Deck CRUD
│       ├── cards/route.ts          # Card CRUD
│       └── study/
│           ├── session/start/      # POST: begin session, get due cards
│           ├── session/answer/     # POST: grade card, apply SM-2
│           └── progress/           # GET: mastery stats + streak
├── components/
│   ├── FlashCard.tsx               # 3D flip card (Framer Motion)
│   ├── DeckCard.tsx                # Deck grid card
│   ├── ProgressBar.tsx             # Animated mastery bar
│   ├── UploadZone.tsx              # Drag-and-drop PDF upload
│   └── PageWrapper.tsx             # Page fade-in animation
└── lib/
    ├── sm2.ts                      # Pure SM-2 algorithm
    ├── gemini.ts                   # Gemini API client
    ├── prisma.ts                   # Prisma singleton
    ├── pdfParser.ts                # PDF text extraction
    └── validation.ts               # Shared input validation
```

---

## Deploying to Vercel

### Option A — Supabase (recommended for free tier)

1. Create a project at [supabase.com](https://supabase.com)
2. Copy the **Connection String** (Session mode, port 5432)
3. Run migrations against Supabase:
   ```bash
   DATABASE_URL="your_supabase_url" npx prisma migrate deploy
   ```

### Option B — Local dev only

Use your local PostgreSQL for development; set up Supabase only when deploying.

### Vercel steps

1. Push to GitHub
2. Go to [vercel.com](https://vercel.com) → **New Project** → import your repo
3. Set environment variables in Vercel dashboard:
   ```
   DATABASE_URL       = your_supabase_connection_string
   GEMINI_API_KEY     = your_gemini_api_key
   ```
4. Deploy

---

## Available Scripts

```bash
npm run dev          # Start development server (http://localhost:3000)
npm run build        # Production build
npm run lint         # ESLint check
npx prisma studio    # Open Prisma DB browser
npx prisma db seed   # Seed demo data
npx tsx scripts/test-sm2.ts  # Run SM-2 algorithm tests
```

---

## How SM-2 Works

The app implements the [SuperMemo 2](https://www.supermemo.com/en/blog/application-of-a-computer-to-improve-the-results-obtained-in-working-with-the-supermemo-method) algorithm:

- After each card, rate yourself: **Forgot (1)** · **Hard (3)** · **Easy (5)**
- Correct answers increase the review interval (`I(n) = I(n-1) × EF`)
- Wrong answers reset the interval to 1 day
- The easiness factor adjusts based on consistent performance
- Cards graduate from `NEW → LEARNING → REVIEW → MASTERED`

---

## Screenshots

> _Add screenshots of the landing page, dashboard, and study session here_

---

## License

MIT
