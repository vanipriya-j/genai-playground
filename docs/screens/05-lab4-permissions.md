# Screen: Lab 4 — Permission-aware RAG (Scaffold)

## Purpose

Placeholder for Milestone 4: identity-aware filtering so unauthorised chunks never enter the prompt.

## Route

`/labs/permissions`

## Screenshot

See [`../screenshots/11-lab4-permissions.md`](../screenshots/11-lab4-permissions.md)

## Flow

No interactive Milestone 1 flow.

Teaser with existing UI:

1. Point at the **User identity** selector (Anita / Ravi / Meera / Admin).
2. Say: “Today identity is loaded; Lab 4 will enforce team/role/clearance before generation.”
3. Mention HR/Finance sample docs as future filter demos.

## Backend actions

None from this page in Milestone 1.

## Important observations

- Milestone 1 Lab 1 does **not** enforce permissions by default.
- Sample docs `hr-leave-policy.md` and `finance-approval-policy.md` exist for later.

## Teaching emphasis

- Retrieval without authorization is a security bug, not a nice-to-have.
- Rejected content must not leak into prompts.

## Classroom note

Do not pretend permissions already work — set expectations clearly.
