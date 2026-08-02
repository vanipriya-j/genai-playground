# Screen: Overview

## Purpose

Orient learners and instructors. Introduces GenAI Systems Lab as an **engineering playground**, not a chatbot product. The visible pipeline is the curriculum map.

## Route

`/`

## Screenshot

See [`../screenshots/01-overview.md`](../screenshots/01-overview.md)

## Flow

1. Instructor opens the app.
2. Class reads the mission sentence and pipeline strip.
3. Point at Lab cards: Lab 1 Ready; Labs 2–4 Next.
4. Click **Knowledge Bases** in the sidebar (recommended) or the Lab 1 card if jumping straight to compare after a pre-seeded KB.

## Backend actions

- Layout/catalog may call `GET /api/knowledge-bases` and `GET /api/users`.
- Optional pre-flight tabs: `/api/health`, `/api/diagnostics`.

## UI components

- Milestone 1 badge
- Brand title + subtitle
- Visible pipeline chips
- Four lab cards with status badges

## Important observations

- Lab 1 is the only complete milestone for this session.
- The right Trace Panel is empty until a query runs.
- Header KB/user selectors are global experiment setup.

## Teaching emphasis

- Systems thinking over “chat magic”
- Pipeline visibility as a design goal
- Labs 2–4 are roadmap, not broken links

## Common student questions

- “Is this ChatGPT with docs?” → No; transparent RAG lab.
- “Why are Labs 2–4 Next?” → Scaffolded for later milestones.

## Related guide section

[`../demo-guide.md`](../demo-guide.md) § Screens — Overview
