# GapFinder AI

**GapFinder AI** is a full-stack RAG-powered diagnostic study workspace built with **Next.js (App Router)**, **TypeScript**, the **Vercel AI SDK** (`ai`, `@ai-sdk/google`, `@ai-sdk/openai`), and **Supabase** (`Auth`, PostgreSQL, `pgvector`, and Row-Level Security).

---

## 1. Problem Understanding & Target User

Students preparing for university or technical exams routinely fall into the **illusion of competence**: passively re-reading lecture slides and textbooks feels fluent and familiar, yet under exam conditions they struggle to explain *why* a mechanism works, distinguish closely related concepts, or trace causal edge cases.

Generic AI chatbots and flashcard apps fail here because they either test shallow definition recall or grade from parametric model memory rather than the student's actual course syllabus. **GapFinder AI** shifts study from passive review to **retrieval-grounded active diagnostic recall**—probing conceptual understanding strictly against the student's own indexed notes and pinpointing exact knowledge gaps with verbatim source citations.

---

## 2. RAG Pipeline Design & Technical Choices

The RAG loop is the central engine powering ingestion, question generation, answer evaluation, and gap remediation:

### 1. Ingestion & Normalization (`/api/ingest`, `lib/rag/chunker.ts`)
- Accepts pasted lecture notes or `.txt` / `.md` file uploads (`80`–`60,000` characters) tagged with `title`, `subject`, and `topic`.
- `normalizeStudyText` standardizes line endings and trims trailing whitespace without breaking paragraph structure.
- Tracks indexing lifecycle (`pending` → `indexed` | `failed`) in `study_documents`.

### 2. Chunking Strategy (`lib/rag/chunker.ts`)
- Splits normalized notes into **320-token chunks (~1,280 chars) with 64-token overlap (~256 chars)** aligned to natural boundaries (paragraph break → newline → sentence punctuation → whitespace).
- **Why 320/64?** Study notes pack dense definitions and causal links into short paragraphs. A 320-token window preserves a complete mechanism inside one embedding without diluting semantic focus, while the 64-token overlap prevents multi-sentence causal chains from being severed across chunk boundaries.
- Persists `chunk_index`, `char_start`, `char_end`, `token_estimate`, and `{ title, subject, topic }` metadata on every chunk.

### 3. Embeddings (`lib/rag/embeddings.ts`, `lib/ai/provider.ts`)
- Uses Vercel AI SDK `embedMany` (document indexing in batches of 50) and `embed` (query retrieval).
- Standardized on **768-dimensional vectors** (`vector(768)` in Postgres):
  - **Google Gemini (default):** `gemini-embedding-001` with `outputDimensionality: 768` and task hints (`RETRIEVAL_DOCUMENT` / `RETRIEVAL_QUERY`).
  - **OpenAI:** `text-embedding-3-small` with `dimensions: 768`.
- Keeping a uniform `768`-dimension vector column allows switching providers via `.env.local` without database migrations.

### 4. Vector Retrieval (`lib/rag/retriever.ts`, `supabase/schema.sql`)
- Executes cosine similarity search via the Postgres RPC `match_document_chunks` (`1 - (embedding <=> query_embedding)`), accelerated by an **HNSW index** (`vector_cosine_ops`) that performs reliably even on small or newly created student libraries (unlike `ivfflat`, which requires training rows).
- Runs with `SECURITY INVOKER` + Row-Level Security (`dc.user_id = auth.uid()`), ensuring strict per-student data isolation.
- Includes a targeted document fallback (`documentId` ordered lookup) when a user selects a specific note whose short query falls below the similarity threshold.

### 5. Grounded Generation & Hallucination Guardrails (`/api/diagnostic/*`, `/api/gaps/closure`)
- **Question Generation (`/api/diagnostic/generate`):** Retrieves top-5 chunks for the topic/focus prompt and uses `generateObject` (`DiagnosticQuestionSchema`) to generate conceptual, `"explain-why"`, application, or compare-and-contrast questions, 2–5 rubric points, and verified `sourceChunkIds`.
- **Answer Evaluation & Gap Extraction (`/api/diagnostic/evaluate`):** Retrieves top-6 chunks matching `topic + question + studentAnswer` and uses `generateObject` (`AnswerEvaluationSchema`) to score mastery (`0–100`), classify status (`mastered` | `partial` | `gap`), separate correct vs. missed points, extract structured `knowledge_gaps` (`omission` | `misconception` | `shallow_understanding`), and produce a chunk-cited remediation + follow-up check question.
- **UUID Sanitization:** Both routes validate every model-returned `chunkId` against the exact set of retrieved chunk UUIDs before database persistence—preventing hallucinated citations.
- **Gap Closure (`/api/gaps/closure`):** Streams live chunk-cited walkthroughs via `streamText` (`toTextStreamResponse()`) or structured remediation via `generateObject` (`GapClosureSchema`).

---

## 3. System Architecture Overview

```text
+-------------------------------------------------------------------------+
|                    Next.js App Router (Frontend UI)                     |
|  / (Landing)  |  /login (Email, Google OAuth, Demo)  |  /dashboard      |
|  /materials (Ingest)  |  /diagnostic (Quiz + Gap Card)  |  /gaps        |
+------------------------------------+------------------------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
|                 Next.js Route Handlers & Auth Middleware                |
|  middleware.ts  |  /auth/callback  |  /api/seed-demo                    |
|  /api/ingest    |  /api/materials  |  /api/gaps  |  /api/gaps/closure   |
|  /api/diagnostic/generate          |  /api/diagnostic/evaluate          |
+-----------------+----------------------------------+--------------------+
                  |                                  |
                  v                                  v
+----------------------------------+   +----------------------------------+
|    RAG & Vercel AI SDK Layer     |   |   Supabase (Auth + PostgreSQL)   |
|  lib/rag/chunker.ts              |   |  Auth (Email, Google OAuth, RLS) |
|  lib/rag/embeddings.ts           |   |  study_documents                 |
|  lib/rag/retriever.ts            |   |  document_chunks (vector(768))   |
|  lib/ai/provider.ts              |   |  match_document_chunks (HNSW)    |
|  lib/ai/schemas.ts & prompts.ts  |   |  diagnostic_attempts             |
|  (gemini-3.5-flash-lite/gpt-4o)  |   |  knowledge_gaps                  |
+----------------------------------+   +----------------------------------+
```

### Key Modules
- `app/page.tsx`, `app/login/page.tsx`, `app/dashboard/page.tsx`, `app/materials/page.tsx`, `app/diagnostic/page.tsx`, `app/gaps/page.tsx` — App Router pages with dedicated route `loading.tsx` skeletons.
- `app/auth/callback/route.ts` — Supabase OAuth PKCE code exchange handler for Google sign-in.
- `components/` — `AuthForm`, `Navbar`, `ScoreSummary`, `MaterialUploader`, `MaterialsManager`, `DiagnosticRunner`, `GapCard`, `GapsTracker`, `SetupNotice`.
- `lib/db/` — `supabase-browser.ts`, `supabase-server.ts`, `config.ts`, `seed.ts`, `types.ts`.
- `supabase/schema.sql` — Extensions (`vector`, `pgcrypto`), tables, HNSW index, RLS policies, explicit `GRANT`s, and `match_document_chunks` RPC.

---

## 4. Trade-Offs, Limitations & Future Improvements

- **Plain-text / Markdown ingestion vs. Layout-aware PDF parsing:** Currently uses a 4-chars/token heuristic on pasted text and `.txt`/`.md` uploads (`chunker.ts`) to stay lightweight and zero-binary. Adding server-side PDF/slide extraction (`pdf-parse` or multimodal extraction) is a natural next step.
- **Pure dense vector retrieval vs. Hybrid BM25 + reranking:** Dense cosine similarity handles conceptual paraphrases well, though exact technical acronyms (e.g., `F0`, `DNP`, `PTE`, `AIMD`) would benefit from combining Postgres `tsvector` full-text search with `pgvector` via Reciprocal Rank Fusion (RRF).
- **Single-turn + follow-up check vs. Multi-turn adaptive probing:** Each session evaluates one deep diagnostic prompt plus a follow-up check. Extending this into a multi-turn adaptive Socratic loop that updates gap confidence dynamically would improve mastery estimation.
- **Spaced repetition scheduling:** Adding FSRS/SM-2 review intervals to `knowledge_gaps` would automatically resurface previously `resolved` gaps for re-verification before exam day.

---

## 5. Local Setup, Environment Variables & Demo Credentials

### 1. Run Database Migration
1. Open your **Supabase Dashboard** → **SQL Editor**.
2. Paste and run [`supabase/schema.sql`](./supabase/schema.sql). This sets up `pgvector`, all 4 tables, HNSW indexing, RLS policies, table/RPC grants, and `match_document_chunks`.

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Set the required values in `.env.local`:
- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase `anon` key
- `SUPABASE_SERVICE_ROLE_KEY` — Supabase `service_role` key (used by `/api/seed-demo` to provision the demo student)
- `AI_PROVIDER` — `google` (default, uses `gemini-3.5-flash-lite` + `gemini-embedding-001`) or `openai` (uses `gpt-4o-mini` + `text-embedding-3-small`)
- `GOOGLE_GENERATIVE_AI_API_KEY` or `OPENAI_API_KEY`

*(Optional for Google Sign-In: enable the Google provider in Supabase Dashboard → **Authentication → Providers → Google** and add `http://localhost:3000/auth/callback` under **Redirect URLs**.)*

### 3. Install & Start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Demo Student Credentials
Click **Demo Student Sign-In** on `/login` (idempotently provisions & seeds sample notes, vector chunks, completed diagnostics, and sample gaps via `/api/seed-demo`), or sign in directly once seeded:
- **Email:** `demo@gapfinder.ai`
- **Password:** `GapFinder@1234`
