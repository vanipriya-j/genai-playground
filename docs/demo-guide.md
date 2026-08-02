# GenAI Systems Lab — Instructor Demo Guide (Milestone 1)

**Audience:** Instructors running a ~2-hour live classroom session for software engineers  
**App stage:** Milestone 1 — Lab 1 (Vanilla LLM vs RAG) + shared ingestion/retrieval backend  
**Not for:** API reference readers, production ops runbooks, or Labs 2–4 deep dives (those labs are scaffolded only)

This guide should let an instructor who has never seen the app run a confident live demo: what to click, what learners should notice, what happens under the hood, and what to say when something fails.

---

## Table of contents

1. [Session goals](#1-session-goals)
2. [Pre-flight checklist](#2-pre-flight-checklist)
3. [System architecture](#3-system-architecture)
4. [Application chrome](#4-application-chrome)
5. [Complete screen walkthrough](#5-complete-screen-walkthrough)
6. [End-to-end user flow (click by click)](#6-end-to-end-user-flow-click-by-click)
7. [What happens under the hood](#7-what-happens-under-the-hood)
8. [API flow](#8-api-flow)
9. [Database flow](#9-database-flow)
10. [Retrieval walkthrough](#10-retrieval-walkthrough)
11. [Sample demo data](#11-sample-demo-data)
12. [Demo questions](#12-demo-questions)
13. [Observability / traces](#13-observability--traces)
14. [Common failure scenarios](#14-common-failure-scenarios)
15. [Classroom notes & timing](#15-classroom-notes--timing)
16. [Glossary](#16-glossary)
17. [Screenshot index](#17-screenshot-index)

Per-screen teaching sheets live in [`docs/screens/`](./screens/).  
Screenshot placeholders live in [`docs/screenshots/`](./screenshots/).

---

## 1. Session goals

By the end of the session, learners should be able to explain:

1. Why a vanilla LLM can sound confident and still be wrong about internal policy.
2. How documents become searchable evidence: extract → chunk → embed → store.
3. What dense retrieval actually returns (chunks + scores), not “the whole knowledge base.”
4. How Top K and similarity threshold change the evidence set.
5. Why RAG answers must cite sources and admit insufficient evidence.
6. Why engineers inspect traces (latency, prompt, retrieval, grounding) instead of trusting the chat bubble.

**Milestone 1 boundary (say this out loud):**  
Lab 1 is fully functional. Labs 2–4 appear in the nav as “coming next” placeholders. Do not demo them as finished features.

---

## 2. Pre-flight checklist

Do this **before** students arrive.

### Environment

| Check | Expected |
| --- | --- |
| App URL loads | Overview page with pipeline strip |
| `/api/health` | `ok: true`, `storeMode: "supabase"` (or `memory` for local-only) |
| `/api/diagnostics` | All steps `ok: true` |
| OpenAI / mock | If no API billing: `AI_PROVIDER=mock`. Say so to the class. |
| Supabase tables | `gsl_*` tables exist; bucket `gsl-documents` exists |

### Demo content ready

- Local file ready to upload: `datasets/incident-management/p1-incident-runbook-v2.md`
- Optional second file for conflict demo: `p1-incident-runbook-v1.md` (archived policy)
- Printed / notes copy of [Demo questions](#12-demo-questions)

### Classroom setup

- Projector on the app, not the IDE
- Browser zoom ~110–125%
- Trace panel visible (desktop width; right side)
- Incognito or clean session if you want a “first create” story
- Backup plan: if live model quota fails mid-session, switch `AI_PROVIDER=mock` and redeploy / restart

---

## 3. System architecture

### Big picture

```mermaid
flowchart LR
  subgraph UI["Browser UI"]
    Nav[Left nav]
    Main[Main experiment area]
    TracePanel[Right trace panel]
  end

  subgraph API["Next.js App Router APIs"]
    KB["/api/knowledge-bases"]
    Upload["/api/documents/upload"]
    Ingest["/api/ingest"]
    Compare["/api/compare"]
    Generate["/api/generate"]
    Retrieve["/api/retrieve"]
    Traces["/api/traces"]
  end

  subgraph AI["Model providers"]
    Embed[Embedding model]
    Gen[Generation model]
  end

  subgraph Data["Supabase"]
    PG[(Postgres + pgvector\ngsl_* tables)]
    Storage[(Storage bucket\ngsl-documents)]
  end

  Nav --> Main
  Main --> KB
  Main --> Upload
  Main --> Ingest
  Main --> Compare
  Main --> Traces
  Compare --> TracePanel

  Upload --> Storage
  Upload --> PG
  Ingest --> Embed
  Ingest --> PG
  Compare --> Embed
  Compare --> PG
  Compare --> Gen
  Retrieve --> Embed
  Retrieve --> PG
  Generate --> Gen
  Traces --> PG
```

### Request path for Lab 1 compare

```mermaid
sequenceDiagram
  participant I as Instructor UI
  participant C as POST /api/compare
  participant R as Retrieval engine
  participant E as Embedding model
  participant DB as gsl_chunks / documents
  participant G as Generation model
  participant T as gsl_query_traces

  I->>C: question + topK + threshold + KB
  par Vanilla path
    C->>G: no-context prompt
    G-->>C: answer A
    C->>T: store vanilla trace
  and RAG path
    C->>E: embed question
    E-->>C: query vector
    C->>R: dense search
    R->>DB: cosine similarity candidates
    DB-->>R: chunks + scores
    R-->>C: Top K after threshold
    C->>G: RAG prompt + evidence
    G-->>C: answer B + citations
    C->>T: store RAG trace + retrieval_results
  end
  C-->>I: both answers + chunk scores + trace IDs
```

### Teaching emphasis

- Frontend never talks to OpenAI or the service-role key.
- Retrieval happens **before** generation for RAG.
- Two Lab 1 answers are **independent** model calls — the vanilla panel does not reuse the RAG answer.

---

## 4. Application chrome

Present on almost every page.

### Left navigation

| Item | Route | Milestone 1 status |
| --- | --- | --- |
| Overview | `/` | Live |
| Knowledge Bases | `/knowledge-bases` | Live |
| Lab 1: LLM vs RAG | `/labs/llm-vs-rag` | Live |
| Lab 2: Retrieval Engineering | `/labs/retrieval` | Placeholder |
| Lab 3: CAG vs RAG | `/labs/cag-vs-rag` | Placeholder |
| Lab 4: Permission-aware RAG | `/labs/permissions` | Placeholder |
| Query Traces | `/traces` | Live |
| Settings | `/settings` | Live (explanatory) |

### Top controls

- **Knowledge base** selector — global. Upload and Lab 1 use this selection.
- **User identity** selector — seeded demo users (Anita/Ravi/Meera/Admin). Milestone 1 Lab 1 does not enforce permissions by default; still useful to introduce identity for later labs.

### Right trace panel

- Empty until an experiment runs
- After Lab 1 / retrieve / generate: shows Request, Retrieval config, Retrieval execution, Prompt, Generation, Result
- **Copy ID** for the active trace

**Instructor tip:** Keep the window wide enough that the right panel stays visible. On narrow screens it hides.

---

## 5. Complete screen walkthrough

Detailed sheets: [`docs/screens/`](./screens/).

### 5.1 Overview — `/`

| Field | Detail |
| --- | --- |
| Purpose | Orient learners to the product and the visible pipeline |
| Screenshot | `docs/screenshots/01-overview.md` |
| UI | Milestone badge, brand/title, pipeline chips, lab cards |
| Actions | Click a lab card or use left nav |
| Backend | Loads catalog of KBs/users via `/api/knowledge-bases`, `/api/users` (layout) |
| DB | Reads `gsl_knowledge_bases`, `gsl_users` |
| AI calls | None |
| Learner takeaway | This is an engineering console, not a chatbot toy; the pipeline is the curriculum |

### 5.2 Knowledge Bases — `/knowledge-bases`

| Field | Detail |
| --- | --- |
| Purpose | Create a KB; upload a file; run full ingest |
| Screenshot | `docs/screenshots/02-knowledge-bases.md` |
| UI | Step 1 KB create/select; Step 2 file + chunk controls; document list; chunk preview |
| Actions | Create KB → Choose file → Upload, chunk, embed, store |
| APIs | `POST /api/knowledge-bases`, `POST /api/documents/upload`, `POST /api/ingest`, `GET /api/documents` |
| DB | Inserts `gsl_knowledge_bases`, `gsl_documents`, `gsl_chunks`; writes Storage object |
| AI | Embedding model (batch) during ingest — skipped/mocked if `AI_PROVIDER=mock` |
| Learner takeaway | Documents do not become “known” until chunked and embedded |

**Important UX teaching point**

- Create clears the name field afterward (so Create can be used again). That is intentional.
- Upload button stays disabled until a **KB is selected** and a **file is chosen**.

### 5.3 Lab 1: LLM vs RAG — `/labs/llm-vs-rag`

| Field | Detail |
| --- | --- |
| Purpose | Side-by-side no-context vs retrieval-grounded generation |
| Screenshot | `docs/screenshots/03-lab1-llm-vs-rag.md` |
| UI | Question, Top K, threshold, model; left “Without retrieval”; right “With retrieval”; View exact prompt; Inspect trace |
| Actions | Edit controls → Compare LLM vs RAG |
| API | `POST /api/compare` then optionally `GET /api/traces/:id` |
| DB | Two `gsl_query_traces` rows; RAG path also writes `gsl_retrieval_results` |
| AI | Query embedding + **two** generation calls |
| Learner takeaway | Same question, different context contracts, different trust properties |

### 5.4 Lab 2 / 3 / 4 placeholders

| Route | Message to class |
| --- | --- |
| `/labs/retrieval` | Milestone 2 — hybrid search, filters, A/B retrieval |
| `/labs/cag-vs-rag` | Milestone 3 — full-document context vs RAG |
| `/labs/permissions` | Milestone 4 — identity filtering before prompt construction |

Open one briefly so learners know the roadmap, then return to Lab 1.

### 5.5 Query Traces — `/traces`

| Field | Detail |
| --- | --- |
| Purpose | Replay past experiments |
| Screenshot | `docs/screenshots/04-traces.md` |
| UI | Refresh, list of traces, click to load right panel |
| API | `GET /api/traces` |
| DB | Reads `gsl_query_traces` |
| AI | None |
| Learner takeaway | Production RAG needs observability, not vibes |

### 5.6 Settings — `/settings`

| Field | Detail |
| --- | --- |
| Purpose | Explain env-driven providers (no secret editing in UI) |
| Screenshot | `docs/screenshots/05-settings.md` |
| Actions | Read-only explanation |
| Learner takeaway | Models and stores are configuration, not hard-coded magic |

---

## 6. End-to-end user flow (click by click)

Use this as your live script (~45–60 minutes of demo inside a 2-hour session).

### A. Landing

1. Open `/`
2. Point to **GenAI Systems Lab** brand and pipeline strip  
3. Say: “Every query should make this pipeline visible.”
4. Click **Knowledge Bases**

### B. Create knowledge base

5. In **Step 1**, type name: `Incident Management`
6. Description: `P1 runbooks for classroom demo`
7. Click **Create knowledge base**
8. Confirm green status + selected KB banner shows the new name
9. Optional: Table Editor → `gsl_knowledge_bases` has a new row

### C. Upload document

10. Stay on Knowledge Bases
11. Confirm **Use this knowledge base** shows Incident Management
12. Click **Choose file** → select `p1-incident-runbook-v2.md`
13. Title autofills or set `P1 Incident Runbook v2`
14. Leave defaults: chunk size `500`, overlap `75`, strategy `paragraph-aware` (value `paragraph`)
15. Team `devops`, classification `internal` (or `confidential` to match doc)

### D. Ingest

16. Click **Upload, chunk, embed, store**
17. Watch status transitions:
    - Uploading and extracting…
    - Uploaded. Generating embeddings…
    - Done: ingested N chunks…
18. Show extracted text preview
19. Show chunk preview cards
20. Show document list entry
21. Optional DB proof: `gsl_documents` + `gsl_chunks` rows; Storage object under `gsl-documents`

### E. Lab 1 — first compare

22. Click **Lab 1: LLM vs RAG**
23. Confirm KB selector still points at Incident Management
24. Question: `Who approves a P1 production rollback?`
25. Top K = `5`, threshold = `0.15` (or `0.05` if using mock embeddings)
26. Click **Compare LLM vs RAG**
27. Wait for both panels

### F. Read the panels

28. Left (**Without retrieval**): may be vague / wrong / general; **no source evidence**
29. Right (**With retrieval**): should mention Incident Commander; show chunk cards + similarity; citations
30. Expand **View exact prompt** on both sides — contrast empty evidence vs `[SOURCE 1]` blocks
31. Click **Inspect trace** → right panel fills

### G. Change Top K

32. Set Top K = `1`
33. Compare again
34. Ask class: “What disappeared from evidence?”

### H. Change threshold

35. Set threshold high (e.g. `0.9`) with mock provider or a weak match question
36. Compare again
37. Show empty / insufficient evidence path when nothing passes

### I. Insufficient evidence question

38. Ask: `What is the SLA for restoring lunar satellite telemetry during a P1?`
39. RAG should admit insufficient authorised/provided evidence (wording depends on model/mock)
40. Emphasize: good systems refuse when ungrounded

### J. Trace viewer page

41. Open **Query Traces**
42. Click several recent rows
43. Copy a trace ID
44. Walk Request → Retrieval → Prompt → Generation → Result

### K. Close

45. Return to Overview
46. Recap pipeline
47. Preview Labs 2–4 as next milestones (do not oversell)

---

## 7. What happens under the hood

### 7.1 Create knowledge base

```text
Click Create
→ POST /api/knowledge-bases { name, description }
→ Zod validate
→ INSERT gsl_knowledge_bases
→ UI selects new KB id
→ GET /api/knowledge-bases refreshes dropdown
```

No AI calls.

### 7.2 Upload file

```text
Choose file + Upload…
→ POST /api/documents/upload (multipart)
→ Validate type/size; sanitize filename
→ Extract text (UTF-8 for md/txt; PDF parser only for PDFs)
→ Upload bytes to Storage bucket gsl-documents
→ INSERT gsl_documents (status, team, classification, extracted_text, …)
→ Return extractedTextPreview
```

No embeddings yet.

### 7.3 Ingest

```text
POST /api/ingest { documentId, chunkConfig, metadata }
→ Load document + extracted text
→ createChunks(text, size/overlap/strategy)
→ embedTexts(chunkContents)   // OpenAI or mock
→ DELETE existing gsl_chunks for document (re-ingest safe)
→ INSERT gsl_chunks (content, metadata, embedding vector)
→ UPDATE gsl_documents.chunk_config
→ Return chunkPreview + summary
```

### 7.4 Lab 1 compare

```text
POST /api/compare
→ Promise.all([
    generate(mode=no-context),
    generate(mode=rag)
  ])

no-context:
  buildNoContextPrompt → generate → persist trace

rag:
  embed(query)
  → dense search gsl_chunks by cosine similarity
  → threshold filter
  → Top K
  → buildRagPrompt with [SOURCE n] blocks
  → generate
  → extract/attach citations
  → persist trace + retrieval_results rows
```

### 7.5 Trace inspect

```text
GET /api/traces/:id
→ load gsl_query_traces
→ load gsl_retrieval_results for that id
→ right panel / Traces page render JSON sections
```

---

## 8. API flow

All routes validate with Zod and return structured `{ error: { code, message, details? } }` (no stack traces to the client).

### `POST /api/knowledge-bases`

- **Purpose:** Create KB  
- **Body:** `{ "name": "Incident Management", "description": "..." }`  
- **DB:** insert `gsl_knowledge_bases`  
- **AI:** none  

### `GET /api/knowledge-bases`

- **Purpose:** List KBs for dropdown  
- **DB:** select `gsl_knowledge_bases`  

### `GET /api/documents?knowledgeBaseId=`

- **Purpose:** List docs in KB  
- **DB:** select `gsl_documents`  

### `POST /api/documents/upload`

- **Purpose:** Store file + extract text + create document row  
- **Body:** multipart `file`, `knowledgeBaseId`, optional metadata  
- **DB/Storage:** Storage upload + insert `gsl_documents`  
- **Errors:** unsupported type, empty file, KB missing, storage failure  

### `POST /api/ingest`

- **Purpose:** Chunk + embed + store vectors  
- **Body example:**

```json
{
  "documentId": "uuid",
  "chunkConfig": {
    "chunkSize": 500,
    "chunkOverlap": 75,
    "strategy": "paragraph"
  },
  "team": "devops",
  "classification": "internal"
}
```

- **AI:** embedding batch  
- **DB:** replace `gsl_chunks` for document  

### `POST /api/compare`

- **Purpose:** Lab 1 dual generation  
- **Body example:**

```json
{
  "knowledgeBaseId": "uuid",
  "query": "Who approves a P1 production rollback?",
  "userId": "11111111-1111-4111-8111-111111111111",
  "model": "gpt-4o-mini",
  "labType": "llm-vs-rag",
  "retrieval": {
    "mode": "dense",
    "topK": 5,
    "similarityThreshold": 0.15,
    "enforcePermissions": false
  }
}
```

- **AI:** 1 query embedding + 2 generations  
- **DB:** 2 traces; RAG path retrieval_results  

### `POST /api/generate`

- **Purpose:** Single-mode generation (`no-context` | `rag` | `full-context`)  
- Used internally by compare; also callable directly  

### `POST /api/retrieve`

- **Purpose:** Retrieval-only experiment (foundation for Lab 2)  
- **AI:** query embedding  
- **DB:** trace + retrieval_results  

### `GET /api/traces` / `GET /api/traces/:id`

- **Purpose:** Observability  

### `GET /api/users`

- **Purpose:** Identity dropdown  

### `GET /api/health` / `GET /api/diagnostics`

- **Purpose:** Instructor/operator pre-flight (not a student feature)

---

## 9. Database flow

Tables are prefixed `gsl_` so they can share a Supabase project with another app. Drop later with `supabase/drop_gsl.sql`.

### Tables touched in Milestone 1 demos

| Table | Written when |
| --- | --- |
| `gsl_knowledge_bases` | Create KB |
| `gsl_documents` | Upload (+ update on ingest) |
| `gsl_chunks` | Ingest |
| `gsl_users` | Seeded by migration (read in UI) |
| `gsl_query_traces` | Every compare/generate/retrieve |
| `gsl_retrieval_results` | RAG / retrieve paths |
| Storage `gsl-documents` | Original file bytes |

### Example records (illustrative)

**gsl_knowledge_bases**

| id | name | description |
| --- | --- | --- |
| `…` | Incident Management | P1 runbooks for classroom demo |

**gsl_documents**

| title | file_name | status | version | team | classification |
| --- | --- | --- | --- | --- | --- |
| P1 Incident Runbook v2 | p1-incident-runbook-v2.md | active | 2 | devops | confidential |

**gsl_chunks**

| chunk_index | token_count | embedding | metadata |
| --- | --- | --- | --- |
| 0 | ~450 | vector(1536) | `{ strategy, chunkSize, sourceDocument, … }` |

**gsl_query_traces**

| lab_type | mode | retrieved_chunk_count | grounding_status | model |
| --- | --- | --- | --- | --- |
| llm-vs-rag | no-context | 0 | no-context | gpt-4o-mini |
| llm-vs-rag | rag | 3 | grounded | gpt-4o-mini |

---

## 10. Retrieval walkthrough

```text
User question
→ Embedding model → query vector
→ Cosine similarity against gsl_chunks.embedding
→ Candidate list with similarity scores
→ Drop scores < similarityThreshold
→ Keep Top K
→ Format evidence as [SOURCE n] blocks
→ Build RAG system prompt (answer only from evidence, cite, admit gaps)
→ Generation model
→ Parse [Source n] citations when present
→ Persist trace + per-chunk retrieval_results
→ UI shows answer, chunks, scores, citations, latencies
```

### Controls in Lab 1

| Control | Effect |
| --- | --- |
| Top K | Max chunks entering the prompt |
| Similarity threshold | Minimum cosine similarity to survive |
| Knowledge base | Scopes the chunk search |
| Model | Generation model id (embeddings use `EMBEDDING_MODEL`) |

### Visual teaching diagram

```mermaid
flowchart TD
  Q[Question] --> QE[Query embedding]
  QE --> VS[Vector search / cosine]
  VS --> Cands[Candidate chunks]
  Cands --> Th[Threshold filter]
  Th --> TK[Top K]
  TK --> Prompt[RAG prompt builder]
  Prompt --> LLM[Generation model]
  LLM --> Ans[Answer + citations]
  Ans --> Trace[query_traces + retrieval_results]
```

---

## 11. Sample demo data

Directory: `datasets/incident-management/`

| File | What it teaches |
| --- | --- |
| `p1-incident-runbook-v2.md` | **Primary demo doc.** Active policy: Incident Commander approves rollback. Contains `ROLLBACK-OWNER-TOKEN-INCIDENT-COMMANDER` spanning a teaching boundary. |
| `p1-incident-runbook-v1.md` | Archived conflict: VP of Engineering approval (legacy). Great for “stale policy” discussion. |
| `deployment-policy.md` | Similar words (rollback/approval) but **not** the approver of record — distractor doc. |
| `rollback-procedure.md` | How-to steps, not approval authority. |
| `service-ownership.csv` | Structured ownership data. |
| `hr-leave-policy.md` | HR-only content (Lab 4 later). |
| `finance-approval-policy.md` | Finance/restricted content (Lab 4 later). |
| `evaluation-questions.json` | Offline eval set — **not** wired into generation. |

### Which questions work well (after ingesting v2)

- Who approves a P1 production rollback?
- Is VP approval still required?
- Communications Lead update cadence (15 minutes)
- Rollback owner token string

### Which intentionally fail / stress the system

| Intent | Question |
| --- | --- |
| No evidence | Lunar satellite telemetry SLA |
| Wrong/distractor docs if ingested | “Who approves rollback?” with only deployment-policy uploaded |
| Version conflict | Ingest v1+v2; ask approver; discuss active vs archived (M1 does not auto-filter archived unless metadata filters used via retrieve API) |
| Chunk overlap | Ask for `ROLLBACK-OWNER-TOKEN-INCIDENT-COMMANDER` after changing chunk size/overlap |
| Hallucination contrast | Vanilla panel on internal approver questions |

---

## 12. Demo questions

### Easy

1. Who approves a P1 production rollback?  
2. How often should the Communications Lead post updates during a P1?  
3. What are normal production deployment hours? *(needs deployment-policy.md ingested)*

### Medium

4. Is VP of Engineering approval still required for a P1 rollback?  
5. What is the first step in the rollback procedure?  
6. Who is primary on-call for checkout-api?

### Hard

7. What token identifies the canonical rollback owner?  
8. Compare v1 vs v2 approval (ingest both; discuss conflict)  
9. “Which document is authoritative for rollback approval and why?”

### No answer / insufficient evidence

10. What is the SLA for restoring lunar satellite telemetry during a P1?  
11. What is the PagerDuty escalation phone tree for Mars colony ops?

### Wrong-chunk / distractor risk

12. Who approves a production rollback? *(with deployment-policy + runbook both present — watch scores)*  
13. Who approves spend above $25,000? *(finance doc; wrong if only devops docs ingested)*

### Top K matters

14. Ask a broad question like “Summarize P1 containment steps” at Top K=1 vs Top K=5 — show missing steps at K=1.

### Threshold matters

15. Raise threshold to `0.9` on a weakly related question — show empty evidence / refusal.  
16. Lower threshold and show noisier chunks entering the prompt (**View exact prompt**).

### RAG clearly beats vanilla

17. Who approves a P1 production rollback?  
18. Exact token `ROLLBACK-OWNER-TOKEN-INCIDENT-COMMANDER`  
19. Communications update interval from the **active** runbook (15 vs legacy 30 in v1)

---

## 13. Observability / traces

### Where traces appear

1. Right-hand **Query Trace** panel after Lab 1  
2. **Query Traces** page (`/traces`)

### Fields (and why engineers care)

| Field | Source | Why it matters |
| --- | --- | --- |
| Trace ID | `gsl_query_traces.id` | Correlate UI ↔ logs ↔ DB |
| Query / lab / mode | Request payload | Reproduce the experiment |
| User / KB | Request | Scope & future permission demos |
| Retrieval config | JSON (`mode`, `topK`, threshold, filters) | Explain result diffs |
| Retrieved chunk count | Retrieval engine | Empty evidence diagnosis |
| Prompt token estimate | Heuristic (~chars/4) | Cost/latency teaching (estimate, not billing truth) |
| Completion token estimate | Heuristic on response | Same |
| Retrieval / generation / total latency | Timers around stages | Performance debugging |
| Model | Config / request | Versioning |
| System / evidence / user prompts | Prompt builder | See exactly what the model saw |
| Response / error | Generation result | Outcome |
| Citations | Parsed/attached sources | Grounding audit |
| Grounding status | `grounded` / `insufficient_evidence` / mode | Product policy signal |
| retrieval_results rows | Per candidate/final chunk | Score forensics |

**Talking point:** If you cannot answer “what evidence did the model see?”, you do not have an operable RAG system.

---

## 14. Common failure scenarios

| Failure | Symptoms | Cause | Recovery |
| --- | --- | --- | --- |
| No chunks retrieved | Right panel empty evidence; grounding insufficient | Empty KB, wrong KB selected, threshold too high, embeddings failed earlier | Check KB selector; re-ingest; lower threshold; run `/api/diagnostics` |
| Wrong chunks | Odd documents in evidence | Distractor docs, low threshold, vague question | Raise threshold; tighten question; show scores |
| Poor chunking | Partial answers; missing token | Chunk size too small / bad strategy | Re-ingest with larger size or overlap; markdown-heading strategy |
| Upload button dead | Label says choose file / select KB | No file or no KB | Select both |
| Create “active again” | Form cleared | Expected UX | Point to selected KB banner |
| Embedding failure | diagnostics `embedding_probe` false; ingest errors | OpenAI quota/billing; bad model name; trailing newline in env | Fix billing or `AI_PROVIDER=mock`; trim env; redeploy |
| Storage failure | upload failed STORAGE_ERROR | Missing `gsl-documents` bucket / permissions | Create private bucket; check service role |
| DB missing tables | health/store errors mentioning relation | Migration not applied | Run `supabase/migrations/20260322000000_init.sql` |
| Model timeout / 502 | Generation error in panel | Provider outage/slow | Retry; mock mode; smaller prompt |
| Hallucinated vanilla answer | Left panel invents approver | No retrieval by design | Contrast with RAG citations |
| “Request failed” vague | Old UI / non-JSON 500 | Platform crash | Use latest deploy; check Vercel logs; `/api/diagnostics` |

---

## 15. Classroom notes & timing

### Suggested 2-hour agenda

| Minutes | Block |
| --- | --- |
| 0–10 | Goals, architecture diagram, chrome tour |
| 10–35 | Knowledge base + ingest live |
| 35–70 | Lab 1 first compare + prompt inspection |
| 70–90 | Top K / threshold / insufficient evidence drills |
| 90–105 | Traces page + failure scenarios |
| 105–120 | Q&A, Labs 2–4 roadmap, take-home questions |

### Things students will ask

- “Is this fine-tuning?” → No. Retrieval + prompting.  
- “Why not paste the whole wiki into the prompt?” → Token limits, cost, staleness; preview Lab 3.  
- “Are similarity scores probabilities?” → No, cosine similarity / ranking signals.  
- “Why mock mode?” → API quota; still real retrieval plumbing.  
- “Did the left side cheat off the right?” → No; independent calls.

### Common misconceptions

- RAG guarantees truth  
- Higher Top K is always better  
- Embeddings understand policies “semantically” without good chunks  
- ChatGPT Plus includes API credits  

### Emphasize

1. Evidence over eloquence  
2. Inspect prompts and traces  
3. Controls (K, threshold) are product decisions  
4. Refusal is a feature  

---

## 16. Glossary

| Term | Plain meaning |
| --- | --- |
| Chunk | A slice of document text stored + embedded as one unit |
| Embedding | Numeric vector representing text for similarity search |
| Dense retrieval | Vector similarity search (vs keyword) |
| Top K | Keep the K best surviving chunks |
| Similarity threshold | Minimum score to keep a chunk |
| RAG | Retrieve evidence, then generate an answer from it |
| Vanilla / no-context | Generate with no retrieved document evidence |
| Citation | Pointer like `[Source 1]` back to evidence blocks |
| Trace | Stored record of retrieval + prompt + generation metrics |
| Grounding | Whether the answer is tied to provided evidence |
| `gsl_` | Table/bucket prefix for this lab in a shared database |

---

## 17. Screenshot index

Create real PNGs later; placeholders describe what to capture:

| File | Capture |
| --- | --- |
| [`screenshots/01-overview.md`](./screenshots/01-overview.md) | Overview pipeline + lab cards |
| [`screenshots/02-knowledge-bases.md`](./screenshots/02-knowledge-bases.md) | Step 1/2 ingest UI with file chosen |
| [`screenshots/03-lab1-llm-vs-rag.md`](./screenshots/03-lab1-llm-vs-rag.md) | Side-by-side results with chunks |
| [`screenshots/04-traces.md`](./screenshots/04-traces.md) | Traces list + right panel open |
| [`screenshots/05-settings.md`](./screenshots/05-settings.md) | Settings explanation card |
| [`screenshots/06-trace-panel.md`](./screenshots/06-trace-panel.md) | Close-up of observability sections |
| [`screenshots/07-chunk-preview.md`](./screenshots/07-chunk-preview.md) | Chunk cards after ingest |
| [`screenshots/08-view-prompt.md`](./screenshots/08-view-prompt.md) | Expanded “View exact prompt” RAG |
| [`screenshots/09-lab2-retrieval.md`](./screenshots/09-lab2-retrieval.md) | Lab 2 scaffold |
| [`screenshots/10-lab3-cag-vs-rag.md`](./screenshots/10-lab3-cag-vs-rag.md) | Lab 3 scaffold |
| [`screenshots/11-lab4-permissions.md`](./screenshots/11-lab4-permissions.md) | Lab 4 scaffold |

---

## Appendix — Instructor one-pager (print)

1. Pre-flight: `/api/diagnostics` all green  
2. Create KB → upload `p1-incident-runbook-v2.md` → ingest  
3. Lab 1 question: who approves P1 rollback?  
4. Show left vs right, prompts, citations  
5. Twist Top K and threshold  
6. Ask lunar telemetry (no evidence)  
7. Open traces  
8. Recap pipeline; Labs 2–4 are next  

**Primary success moment:** learners see the same question produce an ungrounded answer and a cited, evidence-bounded answer — and can explain why.
