# Lab 2 — Retrieval Engineering (instructor notes)

Teaching surface for Milestone 2. No generation — only retrieval observability.

## Route

`/labs/retrieval`

## What to demo

1. Ingest `p1-incident-runbook-v2.md` (optionally v1 archived + `deployment-policy.md`).
2. **Dense** retrieval on “Who approves a P1 production rollback?”
3. Show **Final evidence (Top K)** vs **Candidate pool** (rejected rows keep filter reasons).
4. **A/B:** Config A dense + `status=active` vs Config B keyword.
5. Exact token query: `ROLLBACK-OWNER-TOKEN-INCIDENT-COMMANDER` (keyword often clearest).
6. Raise threshold / lower Top K and watch stats strip change.
7. Open Trace panel → **Retrieval scoreboard**.

## API

`POST /api/retrieve` with `labType: "retrieval"`.

Returns `{ traceId, stats, latencyMs, candidates, finalResults }`.

## Talking points

- Dense ≈ semantic nearness; keyword ≈ lexical overlap; hybrid blends both.
- Filters change the evidence contract before any LLM sees text.
- Rejected candidates are teaching gold — leave them visible.
- Permission toggle is a Lab 4 preview; do not treat it as the full security lab yet.
