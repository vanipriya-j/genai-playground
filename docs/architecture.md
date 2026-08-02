# Architecture

GenAI Systems Lab is a Next.js App Router application that makes a RAG pipeline inspectable end-to-end.

## Pipeline

```text
Document
→ extraction
→ chunking
→ embeddings
→ vector storage
→ query embedding
→ retrieval
→ metadata filtering
→ prompt construction
→ model generation
→ citations
→ trace
```

## Layers

- `app/api/*` — Zod-validated route handlers. No business logic beyond orchestration.
- `lib/ingestion` — extraction, chunking, embedding, persistence.
- `lib/retrieval` — dense / keyword / hybrid search, metadata filters, permissions.
- `lib/prompts` — no-context, RAG, and full-context prompt builders.
- `lib/ai` — provider abstraction for OpenAI-compatible APIs and mock providers.
- `lib/store` — storage interface with Supabase and in-memory implementations.
- `lib/traces` — query trace persistence for the observability panel.

## Provider abstraction

`getAiProvider()` selects:

- `openai` when `OPENAI_API_KEY` is present (or `AI_PROVIDER=openai`)
- `mock` for local/tests (`AI_PROVIDER=mock` or missing key)

Generation and embedding model names come from `GENERATION_MODEL` and `EMBEDDING_MODEL`.

## Storage modes

`getStore()` selects:

- `supabase` when credentials exist (or `DATA_STORE=supabase`)
- `memory` for local development and automated tests

The memory store implements the same interfaces so Milestone 1 can be exercised without cloud credentials. Production deployments should use Supabase + pgvector.

## Security principles demonstrated

- Service-role keys remain server-side only.
- Upload type/size validation and filename sanitization.
- Permission filtering happens before prompt construction.
- Restricted chunk content is redacted from unauthorised candidate views.
- API errors are structured and do not leak stack traces or secrets.
- Basic in-memory rate-limit hooks guard route handlers.

## Milestone scope

- **Milestone 1:** knowledge-base CRUD, Markdown/text ingest, dense retrieval, RAG vs no-context comparison, citations, and query traces (Lab 1).
- **Milestone 2:** Retrieval Engineering lab — dense / keyword / hybrid modes, metadata filters, candidate vs final evidence, A/B retrieval compare, retrieval scoreboard in traces (Lab 2). Uses `POST /api/retrieve` with no generation.
- **Milestones 3–4:** full-context CAG vs RAG and permission-aware RAG labs (scaffolded UI; shared backend already includes permission evaluation).
