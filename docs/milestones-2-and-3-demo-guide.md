# Milestones 2 & 3 — Factual Implementation Guide

**Audience:** Instructors writing a word-for-word live teaching script  
**Source of truth:** Repository implementation as of main (Labs 1–3 Ready)  
**Not this document:** Teaching narration, generic RAG/CAG theory, or planned/unbuilt features

Test baseline when this guide was written:

- Vitest: **10 files, 28 tests, all passed** (`npm run test:run`)
- Playwright: **3 specs, all passed** (`npm run test:e2e`) — Milestone 1, 2, and 3 happy paths

---

## Table of contents

1. [Current status](#1-current-status)
2. [Exact screens](#2-exact-screens)
3. [Lab 2 — every parameter](#3-lab-2--retrieval-engineering-parameters)
4. [Lab 2 execution path](#4-lab-2-execution-path)
5. [Lab 2 experiment matrix](#5-lab-2-experiment-matrix)
6. [Lab 3 — every parameter](#6-lab-3--rag-vs-cag-parameters)
7. [Lab 3 execution paths](#7-lab-3-execution-paths)
8. [Lab 3 metrics](#8-lab-3-metrics)
9. [Lab 3 experiment matrix](#9-lab-3-experiment-matrix)
10. [Cross-lab experiments](#10-cross-lab-experiments)
11. [Seeded / reusable data](#11-seeded--reusable-data)
12. [Token and chunk accounting](#12-token-and-chunk-accounting)
13. [Traces](#13-traces)
14. [Failure scenarios](#14-failure-scenarios)
15. [Tests](#15-tests)
16. [Manual lab flow (2-hour)](#16-manual-lab-flow-2-hour)
17. [Screenshots](#17-screenshots)
18. [Final implementation summary](#18-final-implementation-summary)

---

## 1. Current status

### Milestone 2 — Lab 2 Retrieval Engineering (`/labs/retrieval`)

| Feature | Status |
| --- | --- |
| Dense retrieval | **Implemented** |
| Keyword retrieval | **Implemented** (in-process portable scorer; not Postgres FTS RPC) |
| Hybrid retrieval | **Implemented** |
| Dense / keyword weights (hybrid) | **Implemented** |
| Top K | **Implemented** (UI 1–10) |
| Similarity threshold | **Implemented** for dense/hybrid; **disabled in UI** for keyword; **not applied** in keyword mode server-side |
| Status / team / classification / environment / min version filters | **Implemented** |
| Document-id metadata filter | **Partial** — in Zod/API/`documentMatchesFilters`, **no Lab 2 UI control** |
| Permission enforcement toggle | **Implemented** (Lab 4 preview; uses header User identity) |
| Candidate pool vs Final evidence | **Implemented** |
| Rejection reasons on candidates | **Implemented** |
| A/B compare (two configs, same query) | **Implemented** |
| Retrieval scoreboard in Trace panel | **Implemented** |
| Generation / answers in Lab 2 | **Not implemented** (retrieval-only; copy says so) |
| Sliders | **Not implemented** (number inputs) |

### Milestone 3 — Lab 3 Context Engineering (`/labs/cag-vs-rag`)

| Feature | Status |
| --- | --- |
| Side-by-side RAG vs CAG | **Implemented** |
| Same question + same model on both sides | **Implemented** |
| Document multi-select / entire KB | **Implemented** |
| Teaching presets (controls only) | **Implemented** |
| Visual pipelines | **Implemented** |
| Prompt size bars (RAG vs CAG) | **Implemented** |
| Token / cost / latency metrics | **Implemented** (heuristic tokens + configurable $/1M) |
| View exact prompt | **Implemented** |
| Trace Context metrics | **Implemented** when `retrieval_config.metrics` present |
| RAG mode / hybrid / keyword in Lab 3 | **Not implemented** — Lab 3 hard-codes RAG `mode: "dense"` |
| Metadata filters in Lab 3 UI | **Not implemented** |
| CAG citations list in UI | **Not implemented** (`citations=[]` for CAG) |
| Context-window percentage | **Not implemented** |
| Single “Total tokens” metric | **Not implemented** (separate prompt/completion/context sizes) |
| Token guard / oversize block | **Implemented** (`FULL_CONTEXT_TOKEN_LIMIT`, default 100000) |

### Shared infrastructure confirmation

| Item | Fact |
| --- | --- |
| Lab 1 still works | Confirmed by `tests/e2e/milestone1.spec.ts` (pass) — route `/labs/llm-vs-rag`, API `POST /api/compare` |
| Lab 2 route | `/labs/retrieval` → `components/chat/retrieval-lab.tsx` |
| Lab 3 route | `/labs/cag-vs-rag` → `components/chat/cag-vs-rag-lab.tsx` |
| Shared chrome | `AppShell`, `Sidebar`, header **Knowledge base** / **User identity**, right **Query Trace** panel |
| Shared APIs reused | Lab 2: `POST /api/retrieve`, `GET /api/traces/:id`. Lab 3: `POST /api/cag-vs-rag` → `runGeneration` (rag + full-context) which reuses `retrieve`, prompt builders, `generateFromPrompt`, `persistTrace` |
| Shared prompt infra | `lib/prompts/rag.ts`, `lib/prompts/cag.ts` (full-context wraps CAG) |
| Shared trace infra | `lib/traces/create-trace.ts`, `gsl_query_traces`, `gsl_retrieval_results`, `components/traces/trace-panel.tsx` |
| Navigation structure | Unchanged labels; footer text is `Milestone 3 · Context engineering` |

---

## 2. Exact screens

### Shared header (both labs)

| Control | Exact label | Notes |
| --- | --- | --- |
| Select | `Knowledge base` (`#knowledge-base`) | Global; empty disables useful runs |
| Select | `User identity` (`#user-role`) | Demo users; used when Lab 2 permissions checked |

### 2.1 `/labs/retrieval` — Lab 2

**Chrome**

- Badge: `Lab 2`
- Heading: `Retrieval Engineering`
- Card: `Experiment controls`

**Controls (exact labels)**

| UI element | Type | Default (Config A / single) |
| --- | --- | --- |
| `Query` (`#retrieval-query`) | Textarea | `Who approves a P1 production rollback?` |
| `Single config` | Button (mode) | Active by default |
| `A/B compare` | Button (mode) | Inactive |
| Helper text | Text | `Same query, two retrieval contracts` |
| Panel title | Text | `Retrieval config` (single) or `Config A` / `Config B` |
| `Mode` (`#a-mode` / `#b-mode`) | Select | A: `dense (vector)`; B initial: `keyword (lexical)` |
| `Top K` | Number 1–10 | `5` |
| `Similarity threshold` | Number 0–1 step 0.01 | `0.15`; disabled when Mode=keyword |
| `Status filter` | Select | A: `active`; B initial: `(none)` |
| `Team filter` | Text; placeholder `devops / hr / finance` | empty |
| `Classification` | Select | `(none)` |
| `Environment` | Text; placeholder `production` | empty |
| `Minimum version` | Number; placeholder `e.g. 2` | empty |
| `Dense weight` / `Keyword weight` | Number 0–1 step 0.05 | `0.7` / `0.3` — **only visible when Mode=hybrid** |
| `Enforce permissions (preview of Lab 4; uses selected user identity)` | Checkbox | unchecked |
| `Run retrieval` / `Compare A/B retrieval` | Primary button | Loading: `Running retrieval…` / `Running A/B retrieval…` |

**Mode select option labels:** `dense (vector)`, `keyword (lexical)`, `hybrid`  
**Status options:** `(none)`, `active`, `inactive`, `archived`  
**Classification options:** `(none)`, `public`, `internal`, `confidential`, `restricted`

**Result area**

| Element | Exact label / copy |
| --- | --- |
| Heading | `Retrieval output` or `Config A` / `Config B` |
| Button | `Inspect trace` |
| Stats | `Latency`, `Candidates`, `Final`, `Threshold rejected`, `Metadata rejected`, `Permission rejected` |
| Card | `Final evidence (Top K)` |
| Empty final | `No chunks survived filters into the final evidence set.` |
| Card | `Candidate pool ({n} passed · {m} rejected)` |
| Empty candidates | `No candidates returned for this query/config.` |
| Chunk badges | `passed` / `rejected`; fields `Rank`, `Similarity`, `Keyword`, `Combined`, `status:`, `team:`, `v{n}` |
| Pre-run empty card | `Run retrieval to inspect the candidate pool, rejection reasons, and final Top K evidence. No generation happens in this lab.` |

**Errors (client):** `Create and select a knowledge base first` · `Enter a query` · API message or `Retrieve failed`

**Not present:** tabs, sliders, generation panels, prompt viewer, document-id filter control.

### 2.2 `/labs/cag-vs-rag` — Lab 3

**Chrome**

- Badge: `Lab 3`
- Heading: `Context Engineering`
- Cards: `RAG path`, `CAG path`, `Experiment controls`

**Pipeline chips**

- RAG: `Question` → `Embedding` → `Retrieval` → `Chunks` → `Prompt` → `LLM`
- CAG: `Question` → `Entire context` → `Prompt` → `LLM`

**Controls**

| UI element | Type | Default |
| --- | --- | --- |
| `Teaching presets (populate controls only)` | Button group | none active |
| Preset buttons | `Small document`, `Large document`, `Entire knowledge base`, `Single FAQ-style question`, `Multiple policies` | — |
| `User question` (`#cag-query`) | Textarea | `Who approves a P1 production rollback?` |
| `RAG Top K` (`#cag-topk`) | Number 1–10 | `5` |
| `RAG similarity threshold` (`#cag-threshold`) | Number | `0.15` |
| `Generation model` (`#cag-model`) | Text | `gpt-4o-mini` |
| `CAG document selection` | Checkbox list | Prefer file containing `p1-incident-runbook-v2`, else first doc |
| `Entire knowledge base` / `Clear` | Buttons | — |
| Doc row subtitle | `{file} · ~{ceil(chars/4)} tokens · {status} · v{version}` | heuristic tokens |
| Footer | `Selected {n} of {m} documents for CAG injection. RAG still retrieves from the whole knowledge base.` | — |
| Empty docs | `No documents in this knowledge base yet. Ingest files on the Knowledge Bases page first.` | — |
| Run | `Compare RAG vs CAG` / `Running RAG and CAG…` | — |

**After run**

| Element | Exact label |
| --- | --- |
| Card | `Prompt size visualisation` |
| Bars | `RAG prompt`, `CAG prompt` + `{n} tokens` |
| Note | `Bars use actual constructed prompt token estimates from this run — not mocked sizes.` |
| Panels | `Retrieval-Augmented Generation`, `Context-Augmented Generation` |
| Metrics | See §8 |
| RAG section | `Retrieved chunks` / `No chunks passed retrieval filters.` |
| CAG section | `Injected documents` |
| Expander | `View exact prompt` |
| Button | `Inspect trace` |

**Errors:** `Create and select a knowledge base first` · `Select at least one document for CAG context injection` · API message or `CAG vs RAG compare failed` · panel `Error: …`

---

## 3. Lab 2 — Retrieval Engineering parameters

Knowledge Base and User identity live in the shared header, not inside the Lab 2 card.

### Knowledge base (`#knowledge-base`)

1. **Meaning:** Scope of chunks searched (`listChunksByKnowledgeBase`).
2. **Default:** First KB from `GET /api/knowledge-bases`, or last created.
3. **Allowed:** Any existing KB id.
4. **Backend:** `knowledgeBaseId` on `POST /api/retrieve`.
5. **Consumer:** `app/api/retrieve/route.ts` → `retrieve()`.
6. **Changes:** Entire candidate/final sets.
7. **Does not change:** Query text, config knobs.
8. **Visible:** Different titles/scores; possible empty pool.
9. **Trace:** `Request.knowledgeBaseId`.
10. **Caveat:** Wrong KB is the most common “no candidates” cause.

### Query (`#retrieval-query`)

1. **Meaning:** Retrieval query string (no generation).
2. **Default:** `Who approves a P1 production rollback?`
3. **Allowed:** Non-empty; Zod max 4000.
4. **Backend:** `query`.
5. **Consumer:** Embedding (dense/hybrid) and/or keyword tokenizer.
6. **Changes:** Ranking and which chunks score.
7. **Does not change:** Filters unless you also change them.
8. **Visible:** Candidate/final content and scores.
9. **Trace:** `Request.query`.
10. **Caveat:** Keyword tokens length ≤1 are dropped (`tokenize` filter).

### Mode (`#a-mode`)

1. **Meaning:** Which scorer builds the candidate list.
2. **Default:** `dense` (label `dense (vector)`).
3. **Allowed:** `dense` \| `keyword` \| `hybrid`.
4. **Backend:** `config.mode`.
5. **Consumer:** `lib/retrieval/retrieve.ts` branches.
6. **Changes:** Score fields shown; whether threshold applies; hybrid weight inputs appear.
7. **Does not change:** Metadata/permission filter logic after scoring.
8. **Visible:** `Similarity` / `Keyword` / `Combined` chips; threshold control enabled/disabled.
9. **Trace:** `Retrieval configuration.mode`.
10. **Experiments:** A=`dense`, B=`keyword`, C=`hybrid`.

### Dense / Keyword / Hybrid (behaviors)

| Mode | Embedding call | Scores on cards | Threshold applied? |
| --- | --- | --- | --- |
| dense | Yes (`embedText`) | Similarity, Combined(=similarity) | Yes |
| keyword | No | Keyword, Combined(=keyword) | **No** |
| hybrid | Yes + keyword | Similarity, Keyword, Combined | Yes, on **similarityScore** only |

### Dense weight / Keyword weight

1. **Meaning:** Hybrid blend after min-max normalization.
2. **Default:** `0.7` / `0.3` (`calculateHybridScore` / `hybridSearch`).
3. **Allowed:** UI 0–1 step 0.05; Zod 0–1.
4. **Backend:** `config.denseWeight`, `config.keywordWeight`.
5. **Consumer:** `lib/retrieval/hybrid-search.ts`.
6. **Formula:** `combined = denseWeight × norm(semantic) + keywordWeight × norm(keyword)`.
7. **Normalization:** Min-max across candidate rows; if max==min → `1` if max>0 else `0`.
8. **Visible only when:** Mode = hybrid.
9. **Does not:** Auto-normalize weights to sum to 1 (you can set 1.0/1.0).
10. **Experiments:** A=`0.9/0.1`, B=`0.1/0.9`, C=`0.5/0.5`.

### Top K

1. **Meaning:** Max size of **Final evidence** after filters.
2. **Default:** `5`.
3. **Allowed:** UI/Zod 1–10.
4. **Backend:** `config.topK`.
5. **Also sets candidate pool size:** `candidateLimit = max(topK * 5, 25)`.
6. **Changes:** `Final` count ≤ Top K; candidate pool width.
7. **Does not change:** Whether a chunk fails threshold/metadata before Top K.
8. **Visible:** Final evidence card length; stats `Final`.
9. **Trace:** `retrieval_config.topK`; scoreboard ranks; `retrieved_chunk_count` = final count.
10. **Experiments:** `1` vs `5`. With only one small active doc (1 chunk at default ingest), Top K>1 needs **multiple documents** or larger chunking to show a difference.

### Similarity threshold

1. **Meaning:** Minimum **similarityScore** to pass (dense/hybrid).
2. **Default (UI):** `0.15`. Zod schema default if omitted: `0.2`.
3. **Allowed:** 0–1.
4. **Backend:** `config.similarityThreshold`.
5. **Applied after search** with search-time threshold `0` so rejects remain visible.
6. **Keyword mode:** UI disables input; server skips threshold branch.
7. **Hybrid caveat:** Rows with only keyword score (no similarity) skip threshold check.
8. **Visible:** `Threshold rejected` stat; candidate `filterReason`: `threshold: similarity below cutoff`.
9. **Trace:** config + scoreboard `filterReason`.
10. **Experiments:** `0.01` (mock-friendly) vs `0.15` vs `0.9`.

### Status filter

1. **Meaning:** Require `document.status` equality.
2. **Default Config A:** `active`. Config B initial: `(none)`.
3. **Allowed:** none / active / inactive / archived.
4. **Backend:** `config.metadataFilters.status`.
5. **Reason string:** `metadata: status mismatch`.
6. **Changes:** Archived v1 runbook rejected when `active` set.
7. **Does not change:** Raw search ranking before filter.
8. **Visible:** Metadata rejected++; rejected candidate rows.
9. **Trace:** scoreboard `filterReason`.
10. **Experiments:** `active` vs `(none)` with v1+v2 ingested.

### Team filter

1. **Meaning:** `document.team === value`.
2. **Default:** empty (omitted from payload).
3. **Examples:** `devops`, `hr`, `finance`.
4. **Reason:** `metadata: team mismatch`.
5. **Experiments:** `devops` vs `hr` with HR doc ingested.

### Classification filter

1. **Meaning:** Exact classification match.
2. **Default:** `(none)`.
3. **Allowed:** public / internal / confidential / restricted.
4. **Reason:** `metadata: classification mismatch`.
5. **Experiments:** `confidential` (keeps runbooks) vs `restricted` (finance only if present).

### Environment filter

1. **Meaning:** `document.environment` equality.
2. **Default:** empty.
3. **Seed/default docs:** `production`.
4. **Reason:** `metadata: environment mismatch`.
5. **Experiments:** `production` (pass) vs `staging` (reject all seeded docs).

### Document filter

1. **Status:** **API only** — `metadataFilters.documentId` in Zod/`documentMatchesFilters`.
2. **Lab 2 UI:** **Not implemented** (no control).
3. **Reason if used via API:** `metadata: document mismatch`.

### Minimum version

1. **Meaning:** Keep docs with `version >= minimumVersion`.
2. **Default:** empty.
3. **Backend:** number in `metadataFilters.minimumVersion`.
4. **Reason:** `metadata: version too low`.
5. **Experiments:** `2` rejects seeded v1; `(none)` keeps both if status allows.

### Enforce permissions

1. **Meaning:** Run `evaluateDocumentPermission` with selected User identity.
2. **Default:** false.
3. **Backend:** `config.enforcePermissions` + `userId`.
4. **Consumer:** `lib/retrieval/permissions.ts`.
5. **On reject:** content `[REDACTED]` unless user role is `Platform Administrator`; reason e.g. `permission: team mismatch`.
6. **Visible:** `Permission rejected` stat; redacted candidate text.
7. **Does not:** Replace Lab 4 teaching depth.
8. **Experiments:** Anita + finance doc → reject; Meera/Admin → allow (clearance/team rules).
9. **Caveat:** Memory seed attaches permissions in `scripts/seed.ts`; UI ingest may not create permission rows the same way on Supabase unless seed/migration path does.

### Candidate pool / Final evidence / Rejection reasons

| Concept | Implementation |
| --- | --- |
| Candidate pool | All post-search items that were mapped, including rejected, with original rank |
| Final evidence | Authorised (passed) slice `[0, topK)` with ranks reset to 1..k |
| Passed UI count | `passedPermissionFilter === true` (name is historical; also false for threshold/metadata rejects) |
| Rejection reasons | `filterReason` strings listed in §4 |

### A/B compare

1. **Meaning:** Two independent `POST /api/retrieve` calls, same query.
2. **Default B:** mode keyword, status `(none)`.
3. **Visible:** Side-by-side `Config A` / `Config B` outputs.
4. **Trace:** Inspect loads one trace at a time (A’s after A/B run initially).
5. **Does not:** Share a single atomic server transaction.

### Retrieval scoreboard (Trace)

Loaded via `GET /api/traces/:id` → `retrievalResults` rows: rank, scores, `passed`, `filterReason`. Section title: `Retrieval scoreboard`. Auto-opened when `lab_type === "retrieval"`.

---

## 4. Lab 2 execution path

Exact code path:

```
UI Run retrieval
→ POST /api/retrieve          (app/api/retrieve/route.ts)
→ retrieveSchema              (lib/validation/schemas.ts)
→ retrieve()                  (lib/retrieval/retrieve.ts)
→ persistTrace()              (lib/traces/create-trace.ts)
→ JSON { traceId, stats, latencyMs, candidates, finalResults }
```

### Internal `retrieve()` flow

1. Load chunks: `store.listChunksByKnowledgeBase`
2. Load documents + permissions maps
3. `candidateLimit = max(topK * 5, 25)`
4. **Mode branch**
   - dense/hybrid: `embedText(query)` → `denseSearch` (threshold 0)
   - hybrid: also `keywordSearch` → `hybridSearch`
   - keyword: `keywordSearch` only
5. For each raw hit **in order**:
   1. threshold filter (not keyword mode)
   2. metadata filter (`documentMatchesFilters`)
   3. permission filter (if enabled)
   4. else push to authorised
6. `finalResults = authorised.slice(0, topK)` with new ranks
7. Return stats counts

### Key files / types / tables

| Layer | Path |
| --- | --- |
| UI | `components/chat/retrieval-lab.tsx` |
| API | `app/api/retrieve/route.ts` |
| Engine | `lib/retrieval/retrieve.ts` |
| Dense | `lib/retrieval/vector-search.ts` (cosine) |
| Keyword | `lib/retrieval/keyword-search.ts` |
| Hybrid | `lib/retrieval/hybrid-search.ts` |
| Filters | `lib/retrieval/metadata-filter.ts` |
| Permissions | `lib/retrieval/permissions.ts` |
| Types | `RetrievalConfig`, `RetrievalResult`, `RetrievalMode` in `types/index.ts` |
| Tables | `gsl_query_traces`, `gsl_retrieval_results` (candidates preferred in persist) |

### Trace persistence (Lab 2)

- `lab_type`: `"retrieval"` (from UI)
- `mode`: `"rag"` (generation mode enum reused)
- `prompt_template`: `"retrieval-only"`
- `grounding_status`: `"retrieval_only"`
- No system/evidence/user prompts, no model response
- `retrieved_chunk_count` = **final** count
- Candidate rows written when `candidateResults` provided

### Keyword score formula (code)

```
keywordScore = overlap/queryTokens.length + tfBoost/(contentTokens.length+1)
```

Tokens: lowercase split on `/[^a-z0-9]+/`, length > 1.

### Hybrid score formula (code)

```
combinedScore = denseWeight * normalize(similarity) + keywordWeight * normalize(keyword)
```

---

## 5. Lab 2 experiment matrix

**Shared setup unless noted:** KB created in UI named e.g. `Incident Management`. Ingest with defaults chunk size `500`, overlap `75`, strategy `paragraph-aware` (`paragraph`). Prefer mock threshold `0.01` if embeddings are mock.

| # | Goal | Docs present | Query | Start | Change | Expect |
| --- | --- | --- | --- | --- | --- | --- |
| L2-1 | Dense paraphrase | v2 runbook | `Who can authorise an emergency production rollback during P1?` | dense, K=5, thr=0.01, status=active | — | Final ≥1; candidate shows Similarity; Incident Commander text often present (provider-dependent with live embeddings) |
| L2-2 | Keyword exact id | v2 | `ROLLBACK-OWNER-TOKEN-INCIDENT-COMMANDER` | keyword, K=3 | — | Keyword scores; token string in final/candidates; threshold control disabled |
| L2-3 | Hybrid dense-heavy | v2 + deployment | rollback approval query | hybrid 0.9/0.1, thr=0.01 | — | Combined scores; ranking closer to dense |
| L2-4 | Hybrid keyword-heavy | v2 | exact token query | hybrid 0.1/0.9 | — | Token-bearing chunk rises vs dense-only |
| L2-5 | Top K 1 vs 5 | v2 + deployment + rollback-procedure | `Summarize P1 containment and rollback steps` | dense thr=0.01 K=1 | K=5 | Final count 1→≤5; candidateLimit 25 either way (max(5*5,25)=25 vs max(25,25)) |
| L2-6 | Threshold | v2 | approval query | thr=0.01 | thr=0.9 | Threshold rejected↑; Final may hit 0; reasons `threshold: similarity below cutoff` |
| L2-7 | Active vs archived | v1+v2 | `Who approves a P1 production rollback?` | status=active | status=(none) | With active: archived candidates rejected (`metadata: status mismatch`). With none: v1 may appear in pool/final |
| L2-8 | Min version 2 | v1+v2 | same | status=(none), minVer empty | minVer=2 | v1 rejected `metadata: version too low` |
| L2-9 | Environment | any seeded | any | env empty | env=`staging` | All seeded `production` docs metadata-rejected |
| L2-10 | Team filter | v2 + hr-leave | leave or rollback query | team empty | team=`hr` | Devops docs rejected |
| L2-11 | Document filter | — | — | — | — | **Cannot run from Lab 2 UI**; API-only |
| L2-12 | Wrong KB | two KBs; docs only in A | any | select B | — | Empty or unrelated candidates |
| L2-13 | Permissions preview | finance doc + UI/seed perms | spend approval | enforce off | enforce on + Anita | Permission rejected; `[REDACTED]` for non-admin |
| L2-14 | A/B | v2 | approval query | A dense+active; B keyword+(none) | Run Compare A/B | Two panels; different score types; two traces |

**Trace fields to compare across runs:** `Retrieval configuration`, `Retrieval execution.retrievedChunkCount`, `Retrieval scoreboard` (similarity/keyword/combined/passed/filterReason), stats strip on the page.

**Provider variability:** Dense/hybrid rankings with `AI_PROVIDER=openai` differ from mock embeddings; keyword path is deterministic given same chunk text.

---

## 6. Lab 3 — RAG vs CAG parameters

### Knowledge base

Same shared header control. RAG retrieves from **entire KB**. CAG injects only **checked** documents.

### User question (`#cag-query`)

1. **Meaning:** Identical question for both generations.
2. **Default:** `Who approves a P1 production rollback?`
3. **Backend:** `query` on `POST /api/cag-vs-rag`.
4. **What stays identical:** Question string on both sides.
5. **What changes:** Answers, prompts, metrics.
6. **Trace:** `Request.query` on each of two traces.

### Document selection (CAG only)

1. **Meaning:** Which docs’ `extracted_text` are concatenated into CAG evidence.
2. **Default on load:** Prefer `p1-incident-runbook-v2` filename match.
3. **Allowed:** Any subset; at least one required to run.
4. **Backend:** `documentIds: string[]` (order preserved via Set insertion order from UI array).
5. **Does not affect:** RAG retrieval corpus (still whole KB).
6. **Visible:** `Injected documents` list; CAG prompt size; `Documents` metric.
7. **Trace (CAG):** `retrieval_config.kind: "cag"`, titles/ids in metrics.
8. **Archived/inactive:** Included if checked — **no status filter in Lab 3 UI**.
9. **Source text:** `extracted_text` from documents table/store — **not** re-assembled from chunks.
10. **Truncation:** None aside from failing the token guard.

### Entire knowledge base

Button / preset selects all current document ids for CAG.

### RAG Top K / RAG similarity threshold

1. **Defaults:** `5` / `0.15`.
2. **Backend:** `retrieval.topK`, `retrieval.similarityThreshold`.
3. **Hard-coded mode:** `dense` only (UI does not expose keyword/hybrid).
4. **enforcePermissions:** hard-coded `false` in Lab 3 UI payload.
5. **Visible:** RAG retrieved chunks count/content; RAG prompt size.
6. **Does not change:** CAG injected docs.
7. **Experiments:** K=1 vs 5; thr=0.01 vs 0.9.

### Generation model (`#cag-model`)

1. **Default:** `gpt-4o-mini`.
2. **Backend:** `model` for **both** `runGeneration` calls.
3. **Mock provider:** Ignores live model; returns heuristic evidence-based stub (`lib/ai/generation.ts` `mockGenerate`).

### Teaching presets

| Button label | Query set | Selection logic |
| --- | --- | --- |
| `Small document` | P1 rollback approver | Prefer v2 runbook else shortest text |
| `Large document` | same | Prefer `large-context-demo` else longest |
| `Entire knowledge base` | same | All ids |
| `Single FAQ-style question` | Comms Lead cadence question | Same as small-document |
| `Multiple policies` | `Summarise rollback approval and normal deployment hours.` | Regex on title/filename; up to 5 |

Presets **do not** simulate outputs.

### Token guard

1. **Where:** `buildCagPrompt` / `FULL_CONTEXT_TOKEN_LIMIT` (default **100000**).
2. **What is measured:** Heuristic tokens of the **evidence** string (full injection block).
3. **On exceed:** `AppError` code `FULL_CONTEXT_TOKEN_LIMIT`, HTTP **413**; CAG side fails; RAG may still succeed (independent `Promise.all` — if one throws, whole compare fails because `Promise.all` rejects).
4. **UI:** Error banner from failed compare (both panels may stay previous results or clear depending on client state — client sets error in catch without clearing prior panels only if exception before setState; on failure neither new side is applied).

### Run comparison

Button `Compare RAG vs CAG` → `POST /api/cag-vs-rag` → `{ rag, cag }`.

### Prompt viewer / panels / metrics / traces

See §2.2, §8, §13.

---

## 7. Lab 3 execution paths

### RAG path (code)

```
runCagVsRagCompare
→ runGeneration({ mode: "rag", labType: "cag-vs-rag", retrieval })
→ retrieve() dense…
→ buildRagPrompt(query, finalResults)     // lib/prompts/rag.ts
→ generateFromPrompt()
→ persistTrace (+ metrics on retrieval_config)
```

Pipeline shown in UI matches this (embedding inside retrieve for dense).

### CAG path (code)

```
runGeneration({ mode: "full-context", documentIds, labType: "cag-vs-rag" })
→ load each document by id (Promise.all in given order)
→ require extracted_text
→ buildCagPrompt({ question, documents })  // lib/prompts/cag.ts
→ token guard on evidence
→ generateFromPrompt()  // citations input []
→ persistTrace with retrieval_config.kind = "cag"
```

### Clarifications (from code)

| Question | Answer |
| --- | --- |
| Extracted text or chunks for CAG? | **`extracted_text`** |
| Document order? | Order of `documentIds` after dedupe Set (UI checkbox order / select-all order) |
| Inactive/archived included? | **Yes**, if selected — no Lab 3 status filter |
| Truncation? | No soft truncate; hard fail over limit |
| Same question & model? | **Yes** |
| Independent calls? | **Yes**, `Promise.all` |
| Provider usage returned? | Heuristic `promptTokenEstimate` / `completionTokenEstimate` from `estimateTokens` (chars/4), not tokenizer usage APIs |
| CAG citations? | Empty array; mock/live may still mention titles in prose |

### Separators / source labels (CAG evidence)

```
Document context (full injection):

[DOCUMENT 1]
Title: …
Id: …
Content:
…

[DOCUMENT 2]
…
```

---

## 8. Lab 3 metrics

All token figures use **`estimateTokens` = ceil(trim(length)/4)** unless empty→0 (`lib/ai/token-estimation.ts`). **Not** provider tokenizer usage.

| UI label | Source | Kind |
| --- | --- | --- |
| `Prompt tokens ≈` | `generation.promptTokenEstimate` = estimate of **fullPrompt** at build time | Heuristic |
| `Completion tokens ≈` | `estimateTokens(response)` | Heuristic / mock text length |
| `Context size ≈` | RAG: estimate of RAG evidence string; CAG: `contextTokenEstimate` of evidence block | Heuristic |
| `Prompt size ≈` | `prompt.tokenEstimate` (same full prompt estimate) | Heuristic |
| `Documents` | Distinct docs in RAG finals, or CAG selected count | Exact count |
| `Chunks` | RAG final length; CAG forced **0** with note `(full docs, not chunks)` | Exact |
| `Prompt construction {n} ms` | Timer around prompt build | Exact wall clock |
| `Retrieval {n} ms` | RAG only (`retrieve` latency) | Exact wall clock |
| `No retrieval` | CAG label | — |
| `Generation {n} ms` | `generateFromPrompt` timer | Exact wall clock |
| `Total {n} ms` | UI sum: RAG retrieval+construction+generation; CAG construction+generation | Derived |
| `Input cost` / `Output cost` / `Total cost` | `estimateGenerationCost` = tokens/1e6 × env prices | Derived estimate |
| `Pricing x/y per 1M` | `MODEL_INPUT_COST_PER_1M_TOKENS` (default 0.15), `MODEL_OUTPUT_COST_PER_1M_TOKENS` (default 0.6) | Config |
| Prompt bars | Relative width vs max(rag,cag) prompt tokens | Derived from heuristic tokens |
| `Grounding:` | RAG: `grounded` / `insufficient_evidence`; CAG: mode string `full-context` | Exact enum/string |
| Context-window % | **Not shown** | — |
| Total tokens (single) | **Not shown** | — |
| Provider-reported usage | **Not implemented** | — |

---

## 9. Lab 3 experiment matrix

| # | Experiment | Docs selected | Question | Knobs | What should change | What stays same | Inspect |
| --- | --- | --- | --- | --- | --- | --- | --- |
| L3-1 | One small doc | v2 only | P1 approver | K=5 thr=0.01 | Both may answer; CAG prompt ≥ RAG prompt | Question, model | Prompt bars; View exact prompt |
| L3-2 | One-paragraph FAQ | v2 | Comms Lead cadence (preset) | defaults | CAG still injects full file | Question | CAG evidence length vs RAG chunk |
| L3-3 | Multi-section need | v2 (+ others) | Containment + approval summary | K=1 then K=5 | RAG chunks 1 vs more | CAG injection unchanged if selection fixed | Retrieved chunks |
| L3-4 | Multiple docs | v2 + deployment (preset Multiple policies) | summary query | — | CAG Documents≥2; prompt bar grows | RAG still whole-KB retrieve | Injected documents; bars |
| L3-5 | RAG Top K 1 vs 5 | multi docs | broad summary | K=1→5 | RAG prompt tokens & chunk cards | CAG side if selection fixed | RAG metrics |
| L3-6 | CAG 1 vs many | v2 vs entire KB | approver | — | CAG tokens/cost/latency up | Question | Context metrics |
| L3-7 | No evidence | any | `What is the SLA for restoring lunar satellite telemetry during a P1?` | thr=0.01 | RAG often insufficient_evidence; CAG should say context insufficient | — | Grounding; answers (wording varies) |
| L3-8 | Context growth | large-context-demo | approver | Large document preset | CAG prompt ≫ RAG | — | Bars; ~14k doc token heuristic |
| L3-9 | Token guard | many/large docs + lower `FULL_CONTEXT_TOKEN_LIMIT` in env | any | shrink limit | Compare fails with FULL_CONTEXT_TOKEN_LIMIT | — | Error banner |
| L3-10 | Latency | large CAG vs RAG | any | — | CAG generation/total often higher | — | latency rows |
| L3-11 | Prompt compare | any | any | — | Evidence blocks differ | Question section | View exact prompt both sides |
| L3-12 | Cost compare | large vs small CAG | any | — | Total cost tracks prompt tokens × price | Pricing constants | Input/Total cost |

**Architectural lesson (for script authors, not on-screen copy):** small stable corpora can make CAG attractive; growth/change/cost/window pressure favor RAG. App does **not** claim RAG always wins.

---

## 10. Cross-lab experiments

| Step | Screen | Action | Carry-forward |
| --- | --- | --- | --- |
| 1 | Knowledge Bases | Ingest v1+v2+deployment (+ optional large-context-demo) | KB id in header |
| 2 | Lab 2 | Dense thr=0.01 status=active; note Final chunk text | Top K, threshold values |
| 3 | Lab 2 A/B | A dense+active vs B keyword; note which surfaces token | — |
| 4 | Lab 3 | Set **same** question; set RAG Top K & threshold to Lab 2 winners | **Can carry:** query, Top K, threshold, model, KB |
| 5 | Lab 3 | Select same docs CAG should “know”; Compare | **Cannot carry:** Lab 2 mode keyword/hybrid (Lab 3 RAG is dense-only); Lab 2 metadata filters; permission toggle |
| 6 | Lab 3 | Inspect prompt bars + both prompts + Context metrics | Compare evidence completeness vs Lab 2 final pool |

---

## 11. Seeded / reusable data

**Seed script:** `scripts/seed.ts` → KB name `Incident Management`. Skips `evaluation-questions.json`. Chunk config in seed: 500/75/`paragraph`. Environment always `production`.

**UI ingest** uses the same files manually; metadata defaults from upload form (team/classification selects); status defaults to `active` in store if omitted.

Measured with default ingest 500/75/paragraph and `estimateTokens` (chars/4):

| File | Seed title (filename stem) | Status | Ver | Team | Class | ~chars | ~doc tokens | Chunks | Σ chunk tokens | Lab 2 uses | Lab 3 uses |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `p1-incident-runbook-v2.md` | p1-incident-runbook-v2 | active | 2 | devops | confidential | 1811 | 453 | 1 | 453 | primary dense/keyword | small/FAQ |
| `p1-incident-runbook-v1.md` | p1-incident-runbook-v1 | archived | 1 | devops | confidential | 1143 | 286 | 1 | 286 | status/version conflict | optional CAG conflict |
| `deployment-policy.md` | deployment-policy | active | 2 | devops | internal | 848 | 212 | 1 | 212 | distractor / hours | multi-policy |
| `rollback-procedure.md` | rollback-procedure | active | 2 | devops | internal | 616 | 154 | 1 | 154 | procedural chunks | multi |
| `hr-leave-policy.md` | hr-leave-policy | active | 2 | hr | confidential | 605 | 151 | 1 | 151 | team filter | optional |
| `finance-approval-policy.md` | finance-approval-policy | active | 2 | finance | restricted | 587 | 147 | 1 | 147 | permissions preview | optional |
| `large-context-demo.md` | large-context-demo | active | 2* | devops | internal | 56316 | 14079 | 18 | 18965 | growth (many chunks) | Large document preset |
| `service-ownership.csv` | service-ownership | active | 2 | devops | internal | 307 | 77 | 1 | 77 | structured ownership | optional |
| `evaluation-questions.json` | — | **not seeded** | — | — | — | 3139 | — | — | — | question bank only | question bank |

\*Seed sets version=2 for any non-`v1` filename; file body text may say Version 1.

**Useful exact terms (v2):** `ROLLBACK-OWNER-TOKEN-INCIDENT-COMMANDER`, `Incident Commander`, `15 minutes`  
**v1 conflict:** `VP of Engineering`, `30 minutes`  
**Absent-answer question (eval JSON):** lunar satellite telemetry SLA → insufficient evidence

---

## 12. Token and chunk accounting

| Quantity | Meaning in this app |
| --- | --- |
| Doc list `~N tokens` (Lab 3) | `ceil(extracted_text.length / 4)` |
| Chunk `token_count` / ingest summary | Same heuristic on chunk text at ingest |
| Σ chunk tokens | Can **exceed** doc tokens because of **overlap** (see large-context-demo: 14079 vs 18965) |
| Prompt tokens | Heuristic on full prompt string (system+evidence+user) |
| Context tokens (Lab 3) | Heuristic on evidence block only |
| Completion tokens | Heuristic on model/mock response text |
| Provider usage tokens | **Not used** |

**Why totals disagree**

- Overlap duplicates boundary text across chunks  
- Prompt wrappers + `[SOURCE n]` / `[DOCUMENT n]` labels add tokens  
- RAG evidence ≠ full document  
- CAG evidence = full selected extracted texts + labels  
- Mock vs live responses change completion estimates  

---

## 13. Traces

### Panel section titles (exact)

`Request` → `Retrieval configuration` → optional **`Context metrics`** → `Retrieval execution` → `Retrieval scoreboard` → `Prompt` → `Generation` → `Result`

### Lab 2 (`lab_type: "retrieval"`)

| Section | Typical content |
| --- | --- |
| Request | query, lab `retrieval`, ids |
| Retrieval configuration | mode, topK, threshold, filters, weights, enforcePermissions |
| Retrieval execution | retrievedChunkCount (=final), latency, storedResultRows, rejectedOrFilteredRows |
| Retrieval scoreboard | per-row scores + passed + filterReason (**auto-open**) |
| Prompt / Generation | mostly empty/null for retrieval-only |
| Result | groundingStatus `retrieval_only` |

A/B: two traces; UI inspects one at a time.

### Lab 3 (`lab_type: "cag-vs-rag"`)

| Side | `mode` | `retrieval_config` |
| --- | --- | --- |
| RAG | `rag` | RetrievalConfig + `kind:"rag"` + `metrics` |
| CAG | `full-context` | `{ kind:"cag", documentIds, documentTitles, documentCount, contextTokenEstimate, metrics }` |

**Context metrics** (auto-open with Prompt): executionMode, documentsIncluded, documentCount, retrievedChunks, contextTokenEstimate, prompt/completion tokens, promptConstructionLatencyMs, estimatedCostUsd (+ display), pricing.

`retrieved_chunk_count` on CAG traces stores **document count** (not chunks) — see `runGeneration` persistence.

---

## 14. Failure scenarios

| Trigger | Visible | Backend | Recovery | Partial results |
| --- | --- | --- | --- | --- |
| No KB | `Create and select a knowledge base first` | No call | Select KB | Prior panels unchanged |
| Empty KB | Lab2 empty candidates; Lab3 empty doc list | retrieve empty / no docs | Ingest | — |
| Empty query Lab2 | `Enter a query` | No call | Enter text | — |
| No CAG docs | `Select at least one document…` | No call | Check docs | — |
| All filtered | Final empty; rejects in pool | 200 with finals=[] | Loosen filters/threshold | Candidates visible |
| Threshold high | Threshold rejected↑ | same | Lower thr | Candidates visible |
| Metadata mismatch | Metadata rejected↑; reason strings | same | Fix filter | Candidates visible |
| Hybrid weights extreme | Ranking skew | still 200 | Reset 0.7/0.3 | — |
| Missing extracted_text CAG | API error `DOCUMENT_TEXT_MISSING` | 400 | Re-ingest | Promise.all fails whole compare |
| Context too large | Error with token limit message | 413 `FULL_CONTEXT_TOKEN_LIMIT` | Fewer docs / RAG / raise limit | Whole compare fails |
| Provider quota/timeout | Generation error string / API error | provider error | mock mode / billing | Lab2 unaffected (no gen) |
| Trace persistence failure | API 500 | store error | Check DB | — |
| Mock vs OpenAI | Different dense ranks & answer prose | — | Say which provider | — |

---

## 15. Tests

### Commands

```bash
npm run test:run
npm run test:e2e
# optional live:
RUN_LIVE_MODEL_TESTS=1 OPENAI_API_KEY=... npm run test:live
```

### Latest results (this guide)

- Vitest: **28 passed** / 10 files  
- Playwright: **3 passed** (M1, M2, M3)

### Milestone 2 coverage

| File | Role |
| --- | --- |
| `tests/e2e/milestone2.spec.ts` | UI dense + A/B + scoreboard |
| `tests/integration/retrieval-modes.test.ts` | keyword, hybrid, status filter, candidate/final counts |
| `tests/unit/hybrid-score.test.ts` | hybrid math |
| `tests/unit/permissions.test.ts` | permission helper |
| `tests/integration/ingestion-retrieval.test.ts` | dense + metadata + permissions (shared) |

### Milestone 3 coverage

| File | Role |
| --- | --- |
| `tests/e2e/milestone3.spec.ts` | UI compare + bars + Context metrics |
| `tests/integration/cag-vs-rag.test.ts` | dual run, metrics, traces |
| `tests/unit/cag-prompt.test.ts` | multi-doc + limit |
| `tests/unit/cost-estimation.test.ts` | $/1M math |
| `tests/unit/prompts.test.ts` | full-context limit (shared) |

### Live-provider tests

Optional smoke only (`test:live`); default CI/local uses **mock** embeddings/generation.

---

## 16. Manual lab flow (2-hour)

No narration — control sequence only.

| # | Screen | Control | Start → Change | Query / docs | Inspect |
| --- | --- | --- | --- | --- | --- |
| 1 | `/knowledge-bases` | Create KB | name `Incident Demo` | — | Selected KB banner |
| 2 | same | Upload | v2 runbook | defaults 500/75/paragraph | chunk preview |
| 3 | same | Upload | v1 runbook | team devops | both listed |
| 4 | same | Upload | deployment-policy | — | 3 docs |
| 5 | `/labs/retrieval` | Mode/TopK/Thr/Status | dense / 5 / 0.01 / active | approver query | Final vs Candidate; status rejects on v1 |
| 6 | Lab 2 | Mode | → keyword | exact token query | Keyword scores; thr disabled |
| 7 | Lab 2 | A/B | A dense+active; B keyword+(none) | approver query | dual panels |
| 8 | Lab 2 | Threshold | 0.01 → 0.9 | dense | Threshold rejected; Final maybe 0 |
| 9 | Lab 2 | Top K | 1 → 5 | multi-doc KB | Final count |
| 10 | Trace | Inspect | — | — | Retrieval scoreboard |
| 11 | `/labs/cag-vs-rag` | Preset | Multiple policies | — | selection + query filled |
| 12 | Lab 3 | Thr/K | 0.01 / 5 | — | Compare RAG vs CAG |
| 13 | Lab 3 | Prompt bars + View exact prompt | — | — | size gap |
| 14 | Lab 3 | Preset Large document | add/ingest large-context-demo first | — | CAG bar grows |
| 15 | Lab 3 | Question | lunar telemetry SLA | — | insufficient paths |
| 16 | Trace | Context metrics | — | — | cost/tokens/docs |

Optional uploads for permissions/team: `finance-approval-policy.md`, `hr-leave-policy.md`.

---

## 17. Screenshots

Placeholders (capture PNGs later under `docs/screenshots/images/`):

### Lab 2

| File | Caption focus |
| --- | --- |
| [`screenshots/m2-01-default.md`](./screenshots/m2-01-default.md) | `Retrieval Engineering` + `Experiment controls` |
| [`screenshots/m2-02-dense-result.md`](./screenshots/m2-02-dense-result.md) | `Final evidence (Top K)` dense |
| [`screenshots/m2-03-keyword-result.md`](./screenshots/m2-03-keyword-result.md) | Mode `keyword (lexical)` |
| [`screenshots/m2-04-hybrid-weights.md`](./screenshots/m2-04-hybrid-weights.md) | `Dense weight` / `Keyword weight` |
| [`screenshots/m2-05-candidate-pool.md`](./screenshots/m2-05-candidate-pool.md) | `Candidate pool (N passed · M rejected)` |
| [`screenshots/m2-06-final-evidence.md`](./screenshots/m2-06-final-evidence.md) | Final card close-up |
| [`screenshots/m2-07-rejection-reasons.md`](./screenshots/m2-07-rejection-reasons.md) | `rejected` + filterReason |
| [`screenshots/m2-08-ab-comparison.md`](./screenshots/m2-08-ab-comparison.md) | `Config A` / `Config B` |
| [`screenshots/m2-09-retrieval-scoreboard.md`](./screenshots/m2-09-retrieval-scoreboard.md) | Trace `Retrieval scoreboard` |

### Lab 3

| File | Caption focus |
| --- | --- |
| [`screenshots/m3-01-default.md`](./screenshots/m3-01-default.md) | `Context Engineering` + pipelines |
| [`screenshots/m3-02-document-selection.md`](./screenshots/m3-02-document-selection.md) | `CAG document selection` |
| [`screenshots/m3-03-rag-result.md`](./screenshots/m3-03-rag-result.md) | `Retrieval-Augmented Generation` |
| [`screenshots/m3-04-cag-result.md`](./screenshots/m3-04-cag-result.md) | `Context-Augmented Generation` |
| [`screenshots/m3-05-prompt-comparison.md`](./screenshots/m3-05-prompt-comparison.md) | both `View exact prompt` |
| [`screenshots/m3-06-token-comparison.md`](./screenshots/m3-06-token-comparison.md) | `Prompt size visualisation` |
| [`screenshots/m3-07-latency-comparison.md`](./screenshots/m3-07-latency-comparison.md) | Retrieval / Generation / Total rows |
| [`screenshots/m3-08-context-guard.md`](./screenshots/m3-08-context-guard.md) | FULL_CONTEXT_TOKEN_LIMIT error |
| [`screenshots/m3-09-trace-panel.md`](./screenshots/m3-09-trace-panel.md) | `Context metrics` |

---

## 18. Final implementation summary

### What Lab 2 proves (with this build)

You can change retrieval **mode, weights, Top K, threshold, metadata filters, and permissions** and see **candidate vs final evidence**, **rejection reasons**, and a **scoreboard** — without generation.

### What Lab 3 proves (with this build)

For the **same question and model**, injecting **full extracted documents** (CAG) versus **retrieved chunks** (RAG) changes **prompt size, tokens, estimated cost, and latency**, inspectable in prompts and traces.

### Reliable in classroom

- Keyword exact-token demos (deterministic scorer)  
- Status/version metadata rejects with v1+v2  
- Prompt bar gap on multi-doc or large-context-demo CAG  
- Independent dual traces for Lab 3  
- Mock provider end-to-end without billing  

### Provider / model dependent

- Dense/hybrid rankings and whether paraphrase queries hit the “right” chunk  
- Natural-language answer wording and citation phrasing  
- Absolute latencies and whether CAG exceeds context on live models (guard is heuristic)

### Known limitations

- Lab 2 has no document-id filter control; no generation  
- Lab 3 RAG is dense-only; no metadata filters; no CAG citation UI  
- Tokens/costs are **estimates**, not billing API usage  
- `Promise.all` means CAG token-guard failure fails the whole compare  
- Overview page badge still says `Milestone 1` even though Labs 2–3 are Ready  
- Permission rows depend on seed/store path  

### Deferred to Milestone 4

- Full permission-aware RAG lab UI (`/labs/permissions` still scaffold “Coming next”)  
- Teaching identity filtering as the primary lesson (Lab 2 toggle is preview only)

---

## Appendix — API payloads (actual)

### `POST /api/retrieve`

```json
{
  "knowledgeBaseId": "<uuid>",
  "query": "Who approves a P1 production rollback?",
  "userId": "<uuid>|null",
  "labType": "retrieval",
  "config": {
    "mode": "dense",
    "topK": 5,
    "similarityThreshold": 0.15,
    "enforcePermissions": false,
    "denseWeight": 0.7,
    "keywordWeight": 0.3,
    "metadataFilters": { "status": "active" }
  }
}
```

### `POST /api/cag-vs-rag`

```json
{
  "knowledgeBaseId": "<uuid>",
  "query": "Who approves a P1 production rollback?",
  "documentIds": ["<uuid>", "<uuid>"],
  "userId": null,
  "model": "gpt-4o-mini",
  "labType": "cag-vs-rag",
  "retrieval": {
    "mode": "dense",
    "topK": 5,
    "similarityThreshold": 0.15,
    "enforcePermissions": false
  }
}
```
