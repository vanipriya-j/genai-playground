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
