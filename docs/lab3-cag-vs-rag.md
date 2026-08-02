# Lab 3 — Context Engineering (RAG vs CAG)

Instructor notes for Milestone 3. Students already understand retrieval; this lab asks why we retrieve at all.

## Route

`/labs/cag-vs-rag`

## Learning goal

Same question + same model + same documents. Only **how context reaches the model** changes.

Students should leave able to explain when full-context CAG is fine and when RAG becomes the practical architecture — without being told “RAG is always better.”

## Demo script (~25–35 minutes)

1. Ingest `p1-incident-runbook-v2.md`, `deployment-policy.md`, and `large-context-demo.md`.
2. Open Lab 3. Show the two pipelines (RAG vs CAG).
3. Preset **Small document** → Compare. Note answers may both be good; focus on prompt size.
4. Preset **Large document** → Compare. Watch CAG prompt bar grow; RAG stays chunk-sized.
5. Preset **Entire knowledge base** → Compare. Discuss cost + maintainability as docs change.
6. Preset **Single FAQ-style question** → CAG still injects the whole file for one paragraph.
7. Ask a multi-section question; show RAG pulling several chunks.
8. Absent-answer question (`lunar satellite telemetry`) — both should refuse / lack evidence.
9. Expand **View exact prompt** on both sides; open **Context metrics** in Trace.

## Controls

| Control | Effect |
| --- | --- |
| Document checkboxes | Documents injected on the **CAG** side only |
| Entire knowledge base | Selects all docs for CAG |
| RAG Top K / threshold | Affects RAG retrieval only |
| Presets | Populate query + selection; never simulate outputs |

## Metrics (all from the live run)

- Prompt / completion tokens
- Context size / prompt size
- Document count / chunk count
- Prompt construction, retrieval (RAG), generation, total latency
- Estimated input / output / total USD cost (configurable pricing)

## API

`POST /api/cag-vs-rag`

```json
{
  "knowledgeBaseId": "...",
  "query": "Who approves a P1 production rollback?",
  "documentIds": ["..."],
  "retrieval": { "mode": "dense", "topK": 5, "similarityThreshold": 0.15 }
}
```

Returns `{ rag, cag }` with prompts, metrics, and `traceId`s.

## Talking points

- CAG = context injection, not retrieval and not semantic caching.
- Small / stable corpora can make CAG attractive.
- Growing or frequently changing corpora favor RAG.
- Token growth is a product decision (cost, latency, context window).
- Refusal on missing evidence still matters in both modes.

## Common misconceptions

- “CAG always answers better because it sees everything.”
- “Prompt tokens are free.”
- “If both answer correctly, the architectures are equivalent.”
