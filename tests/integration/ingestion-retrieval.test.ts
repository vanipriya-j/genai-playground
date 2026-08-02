import { describe, expect, it } from "vitest";
import { ingestDocument } from "@/lib/ingestion/ingest";
import { buildRagPrompt } from "@/lib/prompts/rag";
import { retrieve } from "@/lib/retrieval/retrieve";
import { getMemoryStore } from "@/lib/store/memory-store";
import { runGeneration } from "@/lib/services/generate";

describe("ingestion and dense retrieval", () => {
  it("stores chunks and retrieves the expected source", async () => {
    const store = getMemoryStore();
    const kb = await store.createKnowledgeBase({
      name: "Test KB",
      description: "integration",
    });

    const content = [
      "# Active Runbook",
      "",
      "Who approves a P1 production rollback?",
      "The Incident Commander approves and authorizes a P1 production rollback.",
      "ROLLBACK-OWNER-TOKEN-INCIDENT-COMMANDER",
      "",
      "Finance managers do not approve infrastructure rollbacks.",
    ].join("\n");

    const storagePath = `tests/${kb.id}/runbook.md`;
    await store.saveFile(storagePath, Buffer.from(content), "text/markdown");

    const document = await store.createDocument({
      knowledge_base_id: kb.id,
      title: "P1 Incident Runbook v2",
      file_name: "p1-incident-runbook-v2.md",
      file_type: "text/markdown",
      storage_path: storagePath,
      status: "active",
      version: 2,
      team: "devops",
      classification: "confidential",
      extracted_text: content,
    });

    const ingested = await ingestDocument({
      documentId: document.id,
      chunkConfig: { chunkSize: 120, chunkOverlap: 20, strategy: "paragraph" },
    });

    expect(ingested.chunks.length).toBeGreaterThan(0);
    expect(ingested.chunks.every((chunk) => chunk.embedding)).toBeTruthy();

    const execution = await retrieve({
      knowledgeBaseId: kb.id,
      query: "Who approves a P1 production rollback?",
      config: {
        mode: "dense",
        topK: 3,
        similarityThreshold: 0.01,
        enforcePermissions: false,
      },
    });

    expect(execution.finalResults.length).toBeGreaterThan(0);
    expect(
      execution.finalResults.some((result) =>
        result.content.includes("Incident Commander"),
      ),
    ).toBe(true);
  });

  it("ingest without optional metadata keeps document status active", async () => {
    const store = getMemoryStore();
    const kb = await store.createKnowledgeBase({ name: "Status KB" });
    const path = `tests/${kb.id}/status.md`;
    const text = "Incident Commander approves rollback.";
    await store.saveFile(path, Buffer.from(text), "text/markdown");
    const document = await store.createDocument({
      knowledge_base_id: kb.id,
      title: "Status Doc",
      file_name: "status.md",
      file_type: "text/markdown",
      storage_path: path,
      status: "active",
      extracted_text: text,
    });

    const ingested = await ingestDocument({
      documentId: document.id,
      metadata: {
        title: "Status Doc",
        team: "devops",
        classification: "internal",
        status: undefined,
        version: undefined,
      },
    });

    expect(ingested.document.status).toBe("active");
    expect(ingested.document.version).toBe(1);
  });

  it("metadata filters remove incorrect versions", async () => {
    const store = getMemoryStore();
    const kb = await store.createKnowledgeBase({ name: "Version KB" });

    for (const version of [1, 2]) {
      const text =
        version === 1
          ? "Legacy policy: VP of Engineering approves rollback."
          : "Active policy: Incident Commander approves rollback.";
      const path = `tests/${kb.id}/v${version}.md`;
      await store.saveFile(path, Buffer.from(text), "text/markdown");
      const document = await store.createDocument({
        knowledge_base_id: kb.id,
        title: `Runbook v${version}`,
        file_name: `runbook-v${version}.md`,
        file_type: "text/markdown",
        storage_path: path,
        status: version === 1 ? "archived" : "active",
        version,
        team: "devops",
        extracted_text: text,
      });
      await ingestDocument({ documentId: document.id });
    }

    const execution = await retrieve({
      knowledgeBaseId: kb.id,
      query: "Who approves rollback?",
      config: {
        mode: "dense",
        topK: 5,
        similarityThreshold: 0.01,
        enforcePermissions: false,
        metadataFilters: {
          status: "active",
          minimumVersion: 2,
        },
      },
    });

    expect(execution.finalResults.length).toBeGreaterThan(0);
    expect(
      execution.finalResults.every((result) => result.documentVersion === 2),
    ).toBe(true);
    expect(
      execution.candidates.some((result) =>
        result.filterReason?.includes("status"),
      ),
    ).toBe(true);
  });

  it("permission filtering excludes restricted content from RAG prompts", async () => {
    const store = getMemoryStore();
    const kb = await store.createKnowledgeBase({ name: "Perm KB" });
    const text = "Restricted finance detail: CFO approves spend above 25000.";
    const path = `tests/${kb.id}/finance.md`;
    await store.saveFile(path, Buffer.from(text), "text/markdown");

    const document = await store.createDocument({
      knowledge_base_id: kb.id,
      title: "Finance Approval Policy",
      file_name: "finance-approval-policy.md",
      file_type: "text/markdown",
      storage_path: path,
      status: "active",
      version: 1,
      team: "finance",
      classification: "restricted",
      extracted_text: text,
    });

    store.upsertPermission({
      document_id: document.id,
      team: "finance",
      role: null,
      minimum_clearance_level: 2,
      can_read: true,
    });

    await ingestDocument({ documentId: document.id });

    const anita = (await store.listUsers()).find((user) => user.name === "Anita");
    expect(anita).toBeTruthy();

    const execution = await retrieve({
      knowledgeBaseId: kb.id,
      query: "Who approves spend above 25000?",
      config: {
        mode: "dense",
        topK: 5,
        similarityThreshold: 0.01,
        enforcePermissions: true,
      },
      user: anita!,
    });

    expect(execution.finalResults).toHaveLength(0);
    expect(
      execution.candidates.every(
        (result) =>
          result.content === "[REDACTED]" || result.passedPermissionFilter,
      ),
    ).toBe(true);

    const prompt = buildRagPrompt(
      "Who approves spend above 25000?",
      execution.finalResults,
    );
    expect(prompt.evidence).toContain("NO_AUTHORISED_EVIDENCE");
    expect(prompt.fullPrompt).not.toContain("CFO approves spend above 25000");
  });

  it("full-context mode rejects oversized input", async () => {
    const store = getMemoryStore();
    const kb = await store.createKnowledgeBase({ name: "Huge KB" });
    const text = "token ".repeat(20_000);
    const path = `tests/${kb.id}/huge.md`;
    await store.saveFile(path, Buffer.from(text), "text/markdown");
    const document = await store.createDocument({
      knowledge_base_id: kb.id,
      title: "Huge Doc",
      file_name: "huge.md",
      file_type: "text/markdown",
      storage_path: path,
      extracted_text: text,
    });

    const previousLimit = process.env.FULL_CONTEXT_TOKEN_LIMIT;
    process.env.FULL_CONTEXT_TOKEN_LIMIT = "100";
    const { resetConfigCache } = await import("@/lib/config");
    resetConfigCache();

    try {
      await expect(
        runGeneration({
          query: "Summarize",
          mode: "full-context",
          knowledgeBaseId: kb.id,
          documentId: document.id,
        }),
      ).rejects.toThrow(/too large/i);
    } finally {
      if (previousLimit === undefined) {
        delete process.env.FULL_CONTEXT_TOKEN_LIMIT;
      } else {
        process.env.FULL_CONTEXT_TOKEN_LIMIT = previousLimit;
      }
      resetConfigCache();
    }
  });
});
