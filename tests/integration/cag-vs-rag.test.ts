import { describe, expect, it } from "vitest";
import { ingestDocument } from "@/lib/ingestion/ingest";
import { runCagVsRagCompare } from "@/lib/services/generate";
import { getMemoryStore } from "@/lib/store/memory-store";

describe("Lab 3 CAG vs RAG compare", () => {
  it("runs independent RAG and CAG generations with metrics and traces", async () => {
    const store = getMemoryStore();
    const kb = await store.createKnowledgeBase({ name: "CAG KB" });

    const texts = [
      {
        title: "P1 Incident Runbook v2",
        file: "runbook.md",
        body: [
          "The Incident Commander approves and authorizes a P1 production rollback.",
          "ROLLBACK-OWNER-TOKEN-INCIDENT-COMMANDER",
          "Communications Lead posts updates every 15 minutes.",
        ].join("\n"),
      },
      {
        title: "Deployment Policy",
        file: "deploy.md",
        body: "Normal production deployment hours are weekdays between 10:00 and 16:00.",
      },
    ];

    const documentIds: string[] = [];
    for (const item of texts) {
      const path = `tests/${kb.id}/${item.file}`;
      await store.saveFile(path, Buffer.from(item.body), "text/markdown");
      const document = await store.createDocument({
        knowledge_base_id: kb.id,
        title: item.title,
        file_name: item.file,
        file_type: "text/markdown",
        storage_path: path,
        status: "active",
        version: 2,
        team: "devops",
        extracted_text: item.body,
      });
      await ingestDocument({ documentId: document.id });
      documentIds.push(document.id);
    }

    const result = await runCagVsRagCompare({
      knowledgeBaseId: kb.id,
      query: "Who approves a P1 production rollback?",
      documentIds,
      retrieval: {
        mode: "dense",
        topK: 3,
        similarityThreshold: 0.01,
        enforcePermissions: false,
      },
    });

    expect(result.rag.traceId).toBeTruthy();
    expect(result.cag.traceId).toBeTruthy();
    expect(result.rag.metrics?.executionMode).toBe("rag");
    expect(result.cag.metrics?.executionMode).toBe("full-context");
    expect(result.cag.documentCount).toBe(2);
    expect(result.cag.promptTokenEstimate).toBeGreaterThan(
      result.rag.promptTokenEstimate,
    );
    expect(result.cag.metrics?.estimatedCostUsd).toBeGreaterThanOrEqual(0);
    expect(result.cag.prompt.fullPrompt).toContain("[DOCUMENT 1]");
    expect(result.rag.prompt.fullPrompt).toMatch(/SOURCE|evidence|NO_AUTHORISED/i);

    const ragTrace = await store.getTrace(result.rag.traceId);
    const cagTrace = await store.getTrace(result.cag.traceId);
    expect(ragTrace?.lab_type).toBe("cag-vs-rag");
    expect(cagTrace?.lab_type).toBe("cag-vs-rag");
    expect(cagTrace?.mode).toBe("full-context");
    expect(cagTrace?.retrieval_config).toMatchObject({ kind: "cag" });
  });
});
