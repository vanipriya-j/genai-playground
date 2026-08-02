import { describe, expect, it } from "vitest";
import { ingestDocument } from "@/lib/ingestion/ingest";
import { retrieve } from "@/lib/retrieval/retrieve";
import { getMemoryStore } from "@/lib/store/memory-store";

async function seedMixedKb() {
  const store = getMemoryStore();
  const kb = await store.createKnowledgeBase({
    name: "Retrieval Modes KB",
    description: "keyword vs dense vs hybrid",
  });

  const docs = [
    {
      title: "P1 Incident Runbook v2",
      file_name: "p1-incident-runbook-v2.md",
      status: "active" as const,
      version: 2,
      team: "devops",
      text: [
        "# Active Runbook",
        "The Incident Commander approves and authorizes a P1 production rollback.",
        "Canonical token: ROLLBACK-OWNER-TOKEN-INCIDENT-COMMANDER",
        "Communications Lead posts updates every 15 minutes.",
      ].join("\n"),
    },
    {
      title: "P1 Incident Runbook v1",
      file_name: "p1-incident-runbook-v1.md",
      status: "archived" as const,
      version: 1,
      team: "devops",
      text: [
        "# Archived Runbook",
        "Legacy policy: VP of Engineering approves a P1 production rollback.",
        "Communications Lead posts updates every 30 minutes.",
      ].join("\n"),
    },
    {
      title: "Deployment Policy",
      file_name: "deployment-policy.md",
      status: "active" as const,
      version: 2,
      team: "devops",
      text: [
        "# Deployment Policy",
        "Normal production deployment hours are weekdays 10:00 to 16:00.",
        "Rollbacks during freeze windows still require an approved change ticket.",
      ].join("\n"),
    },
  ];

  for (const doc of docs) {
    const path = `tests/${kb.id}/${doc.file_name}`;
    await store.saveFile(path, Buffer.from(doc.text), "text/markdown");
    const created = await store.createDocument({
      knowledge_base_id: kb.id,
      title: doc.title,
      file_name: doc.file_name,
      file_type: "text/markdown",
      storage_path: path,
      status: doc.status,
      version: doc.version,
      team: doc.team,
      classification: "internal",
      environment: "production",
      extracted_text: doc.text,
    });
    await ingestDocument({
      documentId: created.id,
      chunkConfig: { chunkSize: 160, chunkOverlap: 30, strategy: "paragraph" },
    });
  }

  return kb;
}

describe("retrieval modes and filters", () => {
  it("keyword mode ranks the exact owner token highly", async () => {
    const kb = await seedMixedKb();

    const execution = await retrieve({
      knowledgeBaseId: kb.id,
      query: "ROLLBACK-OWNER-TOKEN-INCIDENT-COMMANDER",
      config: {
        mode: "keyword",
        topK: 3,
        similarityThreshold: 0,
        enforcePermissions: false,
      },
    });

    expect(execution.finalResults.length).toBeGreaterThan(0);
    expect(
      execution.finalResults.some((result) =>
        result.content.includes("ROLLBACK-OWNER-TOKEN-INCIDENT-COMMANDER"),
      ),
    ).toBe(true);
    expect(
      execution.finalResults.every(
        (result) => typeof result.keywordScore === "number",
      ),
    ).toBe(true);
  });

  it("hybrid mode returns combined scores", async () => {
    const kb = await seedMixedKb();

    const execution = await retrieve({
      knowledgeBaseId: kb.id,
      query: "Who approves a P1 production rollback?",
      config: {
        mode: "hybrid",
        topK: 3,
        similarityThreshold: 0.01,
        enforcePermissions: false,
        denseWeight: 0.6,
        keywordWeight: 0.4,
      },
    });

    expect(execution.finalResults.length).toBeGreaterThan(0);
    expect(
      execution.finalResults.some(
        (result) => typeof result.combinedScore === "number",
      ),
    ).toBe(true);
    expect(
      execution.finalResults.some((result) =>
        result.content.includes("Incident Commander"),
      ),
    ).toBe(true);
  });

  it("status filter keeps archived candidates inspectable but out of finals", async () => {
    const kb = await seedMixedKb();

    const execution = await retrieve({
      knowledgeBaseId: kb.id,
      query: "Who approves a P1 production rollback?",
      config: {
        mode: "dense",
        topK: 5,
        similarityThreshold: 0.01,
        enforcePermissions: false,
        metadataFilters: { status: "active" },
      },
    });

    expect(execution.finalResults.length).toBeGreaterThan(0);
    expect(
      execution.finalResults.every((result) => result.documentStatus === "active"),
    ).toBe(true);
    expect(execution.stats.metadataRejected).toBeGreaterThan(0);
    expect(
      execution.candidates.some(
        (result) =>
          result.documentStatus === "archived" &&
          Boolean(result.filterReason?.includes("status")),
      ),
    ).toBe(true);
  });

  it("exposes candidate vs final counts for teaching", async () => {
    const kb = await seedMixedKb();

    const execution = await retrieve({
      knowledgeBaseId: kb.id,
      query: "rollback approval",
      config: {
        mode: "dense",
        topK: 1,
        similarityThreshold: 0.9,
        enforcePermissions: false,
      },
    });

    expect(execution.stats.candidateCount).toBeGreaterThanOrEqual(
      execution.stats.finalCount,
    );
    expect(execution.candidates.length).toBe(execution.stats.candidateCount);
    expect(execution.finalResults.length).toBe(execution.stats.finalCount);
  });
});
