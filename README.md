# GenAI Systems Lab

Production-oriented engineering playground for document ingestion, embeddings, dense retrieval, RAG generation, citations, and query traces.

This is **not** a scripted chatbot. Answers come from real model calls (or an explicit mock provider in local/test mode) using the configured context.

## Milestone status

### Milestone 1 — Lab 1 ready

1. Create a knowledge base
2. Upload a Markdown/text file
3. Ingest it into vector storage (Supabase pgvector or local memory store)
4. Ask a question in **Lab 1: LLM vs RAG**
5. Compare no-context vs RAG answers
6. Inspect retrieved chunks, scores, citations, and full traces
7. Deploy to Vercel

### Milestone 2 — Lab 2 ready

1. Open **Lab 2: Retrieval Engineering**
2. Run dense / keyword / hybrid retrieval (no generation)
3. Inspect **candidate pool** vs **final Top K evidence**
4. Apply metadata filters (status, team, classification, environment, min version)
5. A/B two retrieval configs on the same query
6. Inspect retrieval scoreboard in the Trace panel

### Milestone 3 — Lab 3 ready

1. Open **Lab 3: CAG vs RAG**
2. Select one, many, or all documents for CAG injection
3. Compare **RAG** (retrieved chunks) vs **CAG** (full document context)
4. Inspect prompt size bars, token counts, estimated cost, and latency
5. Use teaching presets (small / large / entire KB / FAQ / multiple policies)
6. View exact prompts and Context metrics in the Trace panel

Lab 4 remains scaffolded.

## Stack

- Next.js App Router + TypeScript + Tailwind CSS
- Vercel AI SDK (`ai` + `@ai-sdk/openai`)
- Supabase Postgres + pgvector
- Zod validation
- Vitest + Playwright

## Quick start (local, no cloud credentials)

```bash
npm install
cp .env.example .env.local
# defaults: DATA_STORE=auto (falls back to memory), AI_PROVIDER=auto (falls back to mock)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Optional demo seed:

```bash
npm run db:seed
```

Then create/select the seeded knowledge base in the UI (seed prints the id; with memory store, seed is process-local so prefer UI ingest for `next dev`, or call APIs against the same Node process).

> Note: the in-memory store is per Node process. For the most reliable local walkthrough, create a knowledge base and ingest `datasets/incident-management/p1-incident-runbook-v2.md` from the **Knowledge Bases** page, then open **Lab 1**.

## Supabase setup

Tables are prefixed with `gsl_` so they can share a database with another app and be dropped later via `supabase/drop_gsl.sql`.

1. Use an existing or new Supabase project.
2. Run `supabase/migrations/20260322000000_init.sql` in the SQL editor.
3. Create a private Storage bucket named `gsl-documents` (the app can also attempt to create it with the service role).
4. Set env vars:

```env
SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
DATA_STORE=supabase
```

5. Set an OpenAI-compatible key:

```env
OPENAI_API_KEY=...
GENERATION_MODEL=gpt-4o-mini
EMBEDDING_MODEL=text-embedding-3-small
AI_PROVIDER=openai
```

## Scripts

```json
{
  "dev": "next dev",
  "build": "next build",
  "lint": "next lint",
  "test": "vitest",
  "test:run": "vitest run",
  "test:e2e": "playwright test",
  "db:seed": "tsx scripts/seed.ts",
  "test:live": "tsx scripts/live-model-smoke.ts"
}
```

## Lab 1 walkthrough

1. Go to **Knowledge Bases**
2. Create a knowledge base
3. Upload `datasets/incident-management/p1-incident-runbook-v2.md`
4. Keep defaults: chunk size `500`, overlap `75`, strategy `paragraph-aware`
5. Open **Lab 1: LLM vs RAG**
6. Ask: `Who approves a P1 production rollback?`
7. Compare left (no retrieval) vs right (RAG with chunks/citations)
8. Inspect the right-side trace panel / **Query Traces** page

## Lab 2 walkthrough

1. Ingest at least `p1-incident-runbook-v2.md` (optionally also v1 archived + `deployment-policy.md`)
2. Open **Lab 2: Retrieval Engineering**
3. Query: `Who approves a P1 production rollback?`
4. Mode `dense`, Top K `5`, threshold `0.15` (use `0.01` with mock embeddings)
5. Click **Run retrieval** — compare Final evidence vs Candidate pool
6. Switch to **A/B compare**: Config A `dense` + status `active`, Config B `keyword`
7. Try exact token query: `ROLLBACK-OWNER-TOKEN-INCIDENT-COMMANDER`
8. Inspect **Retrieval scoreboard** in the Trace panel

## Lab 3 walkthrough

1. Ingest `p1-incident-runbook-v2.md`, `deployment-policy.md`, and optionally `large-context-demo.md`
2. Open **Lab 3: CAG vs RAG**
3. Choose preset **Multiple policies** (or select documents manually)
4. Ask: `Who approves a P1 production rollback?`
5. Click **Compare RAG vs CAG**
6. Compare prompt size bars, tokens, estimated cost, and latency
7. Expand **View exact prompt** on both sides
8. Try **Large document** / **Entire knowledge base** presets and the absent-answer question:
   `What is the SLA for restoring lunar satellite telemetry during a P1?`

Cost estimates use configurable `MODEL_INPUT_COST_PER_1M_TOKENS` / `MODEL_OUTPUT_COST_PER_1M_TOKENS` applied to **actual** prompt/completion token estimates from the run.

## API surface

- `POST/GET /api/knowledge-bases`
- `GET /api/documents?knowledgeBaseId=...`
- `POST /api/documents/upload`
- `POST /api/ingest`
- `POST /api/retrieve`
- `POST /api/generate`
- `POST /api/compare`
- `POST /api/cag-vs-rag`
- `GET /api/traces`
- `GET /api/traces/:id`
- `GET /api/users`

All routes validate input with Zod and return structured errors.

## Testing

```bash
npm run test:run
npx playwright install chromium
npm run test:e2e
```

Automated tests use mock embeddings/generation and the memory store. They do **not** call paid models by default.

Optional live smoke:

```bash
RUN_LIVE_MODEL_TESTS=1 OPENAI_API_KEY=... npm run test:live
```

## Vercel deployment

This app lives at the **repository root** (`package.json`, `app/`, `next.config.ts`). Do not set a nested Root Directory.

1. Import the GitHub repo in Vercel.
2. Confirm **Build & Deployment** settings:
   - Framework Preset: **Next.js**
   - Root Directory: empty
   - Output Directory: **not overridden** (must not be `public`)
   - Node.js: **22.x**
3. `vercel.json` in the repo root pins `framework: "nextjs"` and the build/install commands.
4. In **Domains**, open the assigned production hostname (usually `\<project\>-\<team\>.vercel.app`).  
   `https://genai-playground.vercel.app` 404s unless that exact domain is assigned.
5. If URLs redirect to Vercel login, relax **Deployment Protection**.
6. Set env vars from `.env.example` (prefer `DATA_STORE=supabase` in production), redeploy **without build cache**, then confirm `/` loads.

## Sample dataset

See `datasets/incident-management/` for conflicting policy versions, permission-scoped docs, chunk-boundary tokens, and `evaluation-questions.json` (for tests/future eval — not hard-coded into generation).

## Docs

- [Architecture](docs/architecture.md)
- [Lab 2 retrieval notes](docs/lab2-retrieval.md)
- [Lab 3 CAG vs RAG notes](docs/lab3-cag-vs-rag.md)
- **[Milestones 2 & 3 factual demo guide](docs/milestones-2-and-3-demo-guide.md)** — implementation inventory for writing a live teaching script
- [Troubleshooting](docs/troubleshooting.md)
- Screenshots: add captures under `docs/screenshots/` (placeholder)

## Security notes

- Never expose `SUPABASE_SERVICE_ROLE_KEY` or `OPENAI_API_KEY` to the browser.
- Upload size/type limits are enforced server-side.
- Permission filtering is enforced before evidence reaches the model.
