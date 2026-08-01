# Screen: Traces

## Purpose

Inspect historical query executions. This is the **observability console** for RAG debugging: what was asked, what was retrieved, what was generated, how long it took, and under which settings.

## Route

`/traces`

## Screenshot

See [`../screenshots/07-traces.md`](../screenshots/07-traces.md)

## Flow

1. Open Traces after at least one Lab 1 Compare.
2. Select a trace from the list (newest first).
3. Read query, settings, timings, answers, and retrieval rows.
4. Correlate with what students saw in Lab 1 panels.

## Backend actions

| Action | Endpoint | Store |
|--------|----------|-------|
| List traces | `GET /api/traces?knowledgeBaseId=` | `gsl_query_traces` (+ joins) |
| Get trace | `GET /api/traces/:id` | trace + `gsl_retrieval_results` + chunk previews |

## Fields to teach (every one)

| Field | Where it comes from | Why engineers care |
|-------|---------------------|--------------------|
| Query text | User input | Reproducibility |
| Mode (`llm_only` / `rag` / compare pair) | API path | Separates experiments |
| Top K | Request / UI control | Retrieval breadth |
| Threshold | Request / UI control | Noise filter |
| Prompt mode | Request / UI control | Grounding strictness |
| Latency ms | Server timers | Cost/UX |
| Retrieved count | After filter | Empty vs noisy retrieval |
| Answer text | Generation model | Final user-visible output |
| Citations | Prompt/generator citation parse | Trust & audit |
| Similarity scores | Vector distance → similarity | Ranking quality |
| Chunk previews | Joined chunk content | Evidence inspection |
| Document titles | Joined documents | Source attribution |
| Error (if any) | Caught failure | Ops debugging |
| Created at | DB timestamp | Session timeline |

## Important observations

- A Compare run typically creates **two** traces (or a paired structure — confirm in live UI): teach students to inspect the RAG trace for retrieval rows.
- Scores below threshold never appear in the final retrieval set.
- Empty retrieval is a successful system outcome, not necessarily a bug.

## Teaching emphasis

- If you cannot explain a bad answer from the trace, you do not understand the system.
- Traces beat vibes.

## Common student questions

- “Why is similarity 0.72 but it still feels wrong?” → semantic near-misses exist.
- “Where is the prompt?” → show prompt mode + explain construction; full prompt may be in trace payload depending on implementation.
- “Can I re-run the exact same settings?” → yes: copy query + knobs from the trace.

## Common misconceptions

- Trace = model “thoughts.” It is system telemetry.
- High similarity guarantees correctness.

## Related guide section

[`../demo-guide.md`](../demo-guide.md) § Observability
