# Screen: Settings / Diagnostics

## Purpose

Show runtime configuration and health probes so instructors can validate the environment before class and explain mock vs live AI / memory vs Supabase behavior.

## Route

`/settings` (if present in nav) — also teach via direct:

- `GET /api/health`
- `GET /api/diagnostics`

## Screenshot

See [`../screenshots/08-settings.md`](../screenshots/08-settings.md)

## Flow

1. Before class: open `/api/diagnostics` in a browser tab.
2. Confirm store + AI probes are `ok: true`.
3. During class: use Settings (or header chips) to explain which provider/store is active.
4. If something fails mid-demo, return here first.

## Backend actions

| Endpoint | Purpose |
|----------|---------|
| `GET /api/health` | Liveness + basic config summary |
| `GET /api/diagnostics` | Stepwise probes: env, store, embedding, generation |

## Important observations

- `AI_PROVIDER=mock` still teaches architecture; answers are deterministic stubs.
- `DATA_STORE=memory` loses data on cold start / new instance.
- Trailing whitespace in model env vars has broken embeddings before — diagnostics catch this class of issue.

## Teaching emphasis

- Pre-flight is part of professional demo craft.
- Config is product behavior.

## Common student questions

- “Why are answers fake?” → mock provider.
- “Why did my KB disappear?” → memory store / new deploy instance.
- “OpenAI key is set but embeddings fail?” → quota, wrong key type, model name, whitespace.

## Classroom note

Do not dump secrets on the projector. Show status booleans and provider names only.
