# Screen: App Chrome (Sidebar, Header, Trace Panel)

## Purpose

Persistent shell around every page. Students should learn the console mental model: **navigate left, work center, observe right**.

## Routes

Present on all authenticated/public app routes under the main layout.

## Screenshot

See [`../screenshots/09-app-chrome.md`](../screenshots/09-app-chrome.md)

## UI regions

### Left sidebar

- Overview
- Knowledge Bases
- Lab 1 — LLM vs RAG
- Lab 2–4 (scaffolded)
- Traces
- Settings (if linked)

### Header

- App / brand mark
- Knowledge base selector
- User selector (demo multi-tenant teaching hook)
- Environment chips (`ai`, `store`, maybe model names)

### Right Trace Panel

- Latest or selected query summary
- Compact retrieval list
- Link/affordance to full Traces page
- Empty state before first query

## Backend actions

- KB selector change → client state; subsequent API calls include `knowledgeBaseId`
- User selector → client state / headers for ownership teaching (demo users)
- Trace panel refresh → often fed by last compare/query response and/or `GET /api/traces`

## Important observations

- Wrong KB selected is the #1 live-demo footgun.
- Trace panel empty ≠ system broken.
- Environment chips explain “why did this answer look different from yesterday?”

## Teaching emphasis

- Observability belongs beside the workflow, not on a buried admin page.
- Selection state is part of the experiment setup.

## Common misconceptions

- Changing user magically filters vectors incorrectly — teach what ownership actually gates (KB/document access), not retrieval math.
