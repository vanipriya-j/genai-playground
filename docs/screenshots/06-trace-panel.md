# Screenshot: Trace Panel close-up

**Capture file:** `docs/screenshots/images/06-trace-panel.png`  
**Route:** any page after Compare (right rail)  
**Placeholder:** `[SCREENSHOT: Right-hand Query Trace panel sections expanded]`

## Description

Close-up of the observability rail: Request, Retrieval config, Retrieval execution, Prompt, Generation, Result. Ideal after Lab 1 Compare.

## Important UI elements

- Trace ID + Copy
- Query text
- Top K / threshold / mode
- Retrieved chunk count and scores
- Prompt token estimate
- Latencies (retrieval / generation / total)
- Grounding status
- Response / citations / error

## Where the instructor should click

1. After Compare → **Inspect trace**
2. Scroll each section slowly
3. Ask class: “What evidence did the model see?”

## Teaching note

If a field is empty, that is also a teaching moment (e.g. LLM-only mode has no retrieval rows).
