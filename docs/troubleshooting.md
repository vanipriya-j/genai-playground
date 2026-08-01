# Troubleshooting

## App starts but retrieval returns no chunks

- Confirm the document was ingested (chunk preview appears on Knowledge Bases).
- Lower the similarity threshold in Lab 1 (try `0.05` with the mock provider).
- Ensure the selected knowledge base matches the one you ingested into.

## `DATA_STORE=supabase` fails on boot

- Verify `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
- Apply `supabase/migrations/20260322000000_init.sql` in the Supabase SQL editor.
- Enable the `vector` extension.

## Embeddings fail with dimension errors

- `EMBEDDING_DIMENSIONS` must match the migration vector size (default `1536`).
- If you change embedding models/dimensions, update the migration `vector(n)` definition and recreate the `chunks` table/index.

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

This is a **Vercel platform** error (missing deployment/domain), not the Next.js in-app 404 page.

Common causes:

1. **Wrong hostname** — e.g. `https://genai-playground.vercel.app` is not assigned. Use the domain from **Project → Settings → Domains** or the latest Production deployment URL (often `https://<project>-<team>.vercel.app` or a `*.vercel.app` deployment URL).
2. **Deployment Protection / SSO** — protected previews may redirect to Vercel login. For a public lab, turn off protection or allow public access in **Deployment Protection**.
3. **Stale bookmark** — old deployment URLs disappear after garbage collection. Open the newest Production deployment from the Vercel dashboard.

Quick check:

- Dashboard → project **genai-playground** → **Deployments** → open the green Production deploy.
- If that page loads after login but the short domain 404s, assign/fix the production domain under **Domains**.
