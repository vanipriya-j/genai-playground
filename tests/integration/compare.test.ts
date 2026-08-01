import { describe, expect, it } from "vitest";
import { ingestDocument } from "@/lib/ingestion/ingest";
import { runCompare } from "@/lib/services/generate";
import { getMemoryStore } from "@/lib/store/memory-store";

describe("LLM vs RAG compare", () => {
  it("runs independent no-context and RAG generations with traces", async () => {
    const store = getMemoryStore();
    const kb = await store.createKnowledgeBase({ name: "Compare KB" });
    const content =
      "Active policy: The Incident Commander approves a P1 production rollback.";
    const path = `tests/${kb.id}/runbook.md`;
    await store.saveFile(path, Buffer.from(content), "text/markdown");
    const document = await store.createDocument({
      knowledge_base_id: kb.id,
      title: "P1 Incident Runbook v2",
      file_name: "runbook.md",
      file_type: "text/markdown",
      storage_path: path,
      team: "devops",
      extracted_text: content,
    });
    await ingestDocument({ documentId: document.id });

    const result = await runCompare({
      knowledgeBaseId: kb.id,
      query: "Who approves a P1 production rollback?",
      retrieval: {
        mode: "dense",
        topK: 3,
        similarityThreshold: 0.01,
        enforcePermissions: false,
      },
    });

    expect(result.vanilla.response.length).toBeGreaterThan(0);
    expect(result.rag.response.length).toBeGreaterThan(0);
    expect(result.vanilla.traceId).not.toBe(result.rag.traceId);
    expect(result.rag.retrieval.finalResults.length).toBeGreaterThan(0);
    expect(result.rag.citations.length).toBeGreaterThan(0);

    const traces = await store.listTraces();
    expect(traces.length).toBeGreaterThanOrEqual(2);
  });
});
