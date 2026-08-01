# Screen: Lab 1 — LLM vs RAG

## Purpose

Compare **no-context LLM** answers with **RAG-grounded** answers for the same question, side by side, with retrieved evidence, exact prompts, and a full trace.

## Route

`/labs/llm-vs-rag`

## Screenshot

See [`../screenshots/03-lab1-llm-vs-rag.md`](../screenshots/03-lab1-llm-vs-rag.md) and [`../screenshots/08-view-prompt.md`](../screenshots/08-view-prompt.md)

## Flow

1. Confirm header KB selector matches the ingested Incident Management KB.
2. Enter question; set Top K and similarity threshold; optionally model.
3. Click **Compare LLM vs RAG**.
4. Read left (**Without retrieval**) vs right (**With retrieval**).
5. Expand **View exact prompt** on both sides.
6. Click **Inspect trace** → right Trace Panel fills.
7. Re-run with Top K=1, then high threshold, then an insufficient-evidence question.

## Backend actions

| Action | Endpoint |
|--------|----------|
| Compare | `POST /api/compare` |
| Load trace detail | `GET /api/traces/:id` |

`POST /api/compare` internally:

1. Generate no-context answer
2. Embed query
3. Dense retrieve + threshold + Top K
4. Build grounded prompt
5. Generate RAG answer
6. Persist traces (+ retrieval_results on RAG path)

## UI components

- Question textarea
- Top K, threshold, model controls
- Compare button
- Left panel: Without retrieval
- Right panel: With retrieval + chunk score cards + citations
- View exact prompt expanders
- Inspect trace affordance

## State changes

- `selectedTrace` updates in lab context
- Right Trace Panel populates
- Local answer/chunk state for both panels

## Expected outputs

- Left: fluent answer, no source cards
- Right: answer citing runbook evidence when retrieval succeeds
- Chunk cards with similarity scores
- Trace with latencies, prompts, grounding status

## Common errors

| Symptom | Cause | Recovery |
|---------|-------|----------|
| “Select a knowledge base” | Header KB empty | Select KB |
| Empty RAG evidence | Wrong KB / high threshold / no embeddings | Fix KB; lower threshold; re-ingest |
| Both panels mock-ish | `AI_PROVIDER=mock` | Explain; optional live OpenAI |
| Timeout / generation error | Provider quota/outage | Retry; diagnostics; mock |

## Learner takeaway

Same question, different context contracts, different trust properties. Eloquence ≠ evidence.

## Teaching emphasis

- Independent generations (left does not rewrite right)
- Controls change evidence before generation
- Refusal / insufficient evidence is a success mode

## Demo anchors

- Who approves a P1 production rollback?
- Lunar satellite telemetry SLA (insufficient evidence)
- Top K=1 vs 5; threshold 0.15 vs 0.9

## Related guide section

[`../demo-guide.md`](../demo-guide.md) § Screens — Lab 1
