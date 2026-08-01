# Troubleshooting

## App starts but retrieval returns no chunks

- Confirm the document was ingested (chunk preview appears on Knowledge Bases).
- Lower the similarity threshold in Lab 1 (try `0.05` with the mock provider).
- Ensure the selected knowledge base matches the one you ingested into.

## `DATA_STORE=supabase` fails on boot

- Verify `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
- Apply `supabase/migrations/20260322000000_init.sql` in the Supabase SQL editor.
- Enable the `vector` extension.
- Lab tables are prefixed `gsl_` (and storage bucket `gsl-documents`) so they can share a DB. Remove later with `supabase/drop_gsl.sql`.

## Embeddings fail with dimension errors

- `EMBEDDING_DIMENSIONS` must match the migration vector size (default `1536`).
- If you change embedding models/dimensions, update the migration `vector(n)` definition and recreate the `gsl_chunks` table/index.

## PDF upload errors

- Only text-extractable PDFs are supported in v1.
- Scanned/image-only PDFs return `SCANNED_PDF_UNSUPPORTED`.

## Tests unexpectedly call a paid API

- Unit/integration/e2e defaults force `AI_PROVIDER=mock` and `DATA_STORE=memory`.
- Live calls require `RUN_LIVE_MODEL_TESTS=1` and `OPENAI_API_KEY`.

## Vercel deployment cannot write files

- Use Supabase Storage (`DATA_STORE=supabase`) in production.
- The memory store is process-local and not durable across serverless invocations.

## Vercel shows `404: NOT_FOUND` (Code: NOT_FOUND)

This can be either a wrong hostname **or** a project that was imported before Next.js existed and still has static-site build settings.

### 1. Confirm build settings (most common after an empty first import)

In Vercel → **Project → Settings → Build & Deployment**:

| Setting | Required value |
| --- | --- |
| Framework Preset | **Next.js** (not Other) |
| Root Directory | empty / `.` (repo root where `package.json` + `app/` live) |
| Build Command | `npm run build` (or default) |
| Output Directory | **leave empty / Override OFF** — do **not** set `public` or `.next` |
| Install Command | `npm install` |
| Node.js Version | **22.x** |

This repo includes `vercel.json` (`framework: nextjs`) and `.nvmrc` / `engines.node = 22.x` so new deploys pin the correct framework and runtime.

After correcting settings: **Deployments → … → Redeploy** (uncheck “Use existing Build Cache”).

### 2. Confirm hostname

- Use the domain under **Settings → Domains** (for this project that is typically `genai-playground-<team>.vercel.app`).
- `https://genai-playground.vercel.app` returns platform 404 unless that exact hostname is assigned.

### 3. Deployment Protection

If the deployment URL redirects to Vercel login, relax **Deployment Protection** for public access.
