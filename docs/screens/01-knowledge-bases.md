# Screen: Knowledge Bases

## Purpose

Create a knowledge base, upload a document, run the full ingest pipeline (extract → chunk → embed → store), and inspect chunk previews. This is the **data plane** of RAG.

## Route

`/knowledge-bases`

## Screenshot

See [`../screenshots/02-knowledge-bases.md`](../screenshots/02-knowledge-bases.md) and [`../screenshots/07-chunk-preview.md`](../screenshots/07-chunk-preview.md)

## Flow

1. **Step 1:** Enter name/description → **Create knowledge base**.
2. Confirm the selected-KB banner shows the new KB (form fields clear on purpose).
3. **Step 2:** Choose file, set title/team/classification/chunk controls.
4. Click **Upload, chunk, embed, store**.
5. Watch status: uploading → embeddings → done with chunk count.
6. Inspect extracted text preview + chunk preview cards.
7. Confirm document appears in the document list.

## Backend actions

| Action | Endpoint | What happens |
|--------|----------|--------------|
| List KBs | `GET /api/knowledge-bases` | Read `gsl_knowledge_bases` |
| Create KB | `POST /api/knowledge-bases` | Insert KB row |
| List docs | `GET /api/documents?knowledgeBaseId=` | Read `gsl_documents` |
| Upload file | `POST /api/documents/upload` | Storage object + document row + text extraction |
| Ingest | `POST /api/ingest` | Chunk → embed → write `gsl_chunks` (+ vectors) |

## UI components

- Step 1 create form (name, description, Create)
- Selected KB banner / selector (“Use this knowledge base”)
- Step 2 file picker, title, team, classification
- Chunk size, overlap, strategy controls
- Primary CTA: **Upload, chunk, embed, store**
- Status / error banners
- Extracted text preview
- Chunk preview list
- Document list for the selected KB

## User actions

- Create KB
- Select KB
- Choose file + metadata
- Tune chunking
- Run ingest
- Read chunk cards aloud in class

## State changes

- `knowledgeBaseId` becomes the new/selected KB (global context)
- Local preview + chunks populate after ingest
- Document list refreshes

## Expected outputs

- Status like `Done: ingested N chunks…`
- Chunk cards with token estimates and overlapping text
- Document row with embedded/ready status

## Common errors

| Symptom | Likely cause | Recovery |
|---------|--------------|----------|
| Upload disabled | No KB or no file | Select both |
| Create “undone” | Form cleared | Expected; check banner |
| Embedding failure | Quota / model / env whitespace | `/api/diagnostics`; mock mode |
| STORAGE_ERROR | Missing `gsl-documents` bucket | Create private bucket |
| Relation missing | Migration not applied | Run init SQL |

## Learner takeaway

Documents are not “in the brain” until they are chunked and embedded. Chunk boundaries are a design choice you can see.

## Teaching emphasis

- Create ≠ Upload
- Overlap exists so facts near boundaries survive
- Inspect chunks before trusting Lab 1 answers

## Common student questions

- “Why didn’t Create upload my file?” → Two steps.
- “Why do chunks repeat sentences?” → Overlap.
- “Can I change chunk size later?” → Re-ingest with new settings.

## Related guide section

[`../demo-guide.md`](../demo-guide.md) § Screens — Knowledge Bases
