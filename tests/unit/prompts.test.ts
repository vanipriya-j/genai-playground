import { describe, expect, it } from "vitest";
import { buildFullContextPrompt } from "@/lib/prompts/full-context";
import { buildNoContextPrompt } from "@/lib/prompts/no-context";
import { buildRagPrompt, formatEvidenceBlocks } from "@/lib/prompts/rag";
import { AppError } from "@/lib/utils/errors";
import type { RetrievalResult } from "@/types";

const result: RetrievalResult = {
  chunkId: "c1",
  documentId: "d1",
  documentTitle: "P1 Incident Runbook",
  content: "The Incident Commander approves rollback.",
  rank: 1,
  similarityScore: 0.91,
  metadata: { chunkIndex: 12 },
  passedPermissionFilter: true,
};

describe("prompt construction", () => {
  it("builds no-context prompts without evidence", () => {
    const prompt = buildNoContextPrompt("Who approves rollback?");
    expect(prompt.evidence).toBe("");
    expect(prompt.fullPrompt).toContain("Question");
  });

  it("formats citations for RAG evidence", () => {
    const { evidence, citations } = formatEvidenceBlocks([result]);
    expect(evidence).toContain("[SOURCE 1]");
    expect(evidence).toContain("Chunk: 12");
    expect(citations[0]?.sourceIndex).toBe(1);
  });

  it("builds RAG prompts that require evidence-only answers", () => {
    const prompt = buildRagPrompt("Who approves rollback?", [result]);
    expect(prompt.system).toMatch(/ONLY from the provided evidence/i);
    expect(prompt.evidence).toContain("[SOURCE 1]");
  });

  it("enforces full-context token limit guard", () => {
    expect(() =>
      buildFullContextPrompt({
        question: "q",
        documentTitle: "huge",
        documentText: "word ".repeat(1000),
        tokenLimit: 50,
      }),
    ).toThrow(AppError);
  });
});
