import { describe, expect, it } from "vitest";
import {
  applyChunkOverlapInvariant,
  createChunks,
} from "@/lib/ingestion/chunk";

describe("createChunks", () => {
  it("creates paragraph-aware chunks and propagates metadata", () => {
    const text = [
      "Alpha paragraph explains the rollback owner.",
      "",
      "Beta paragraph continues with recovery checks and monitoring.",
      "",
      "Gamma paragraph closes with communication cadence.",
    ].join("\n");

    const chunks = createChunks(
      text,
      { chunkSize: 40, chunkOverlap: 5, strategy: "paragraph" },
      { sourceDocument: "runbook.md", team: "devops" },
    );

    expect(chunks.length).toBeGreaterThan(0);
    expect(chunks[0]?.metadata.sourceDocument).toBe("runbook.md");
    expect(chunks[0]?.metadata.team).toBe("devops");
    expect(chunks.every((chunk) => typeof chunk.tokenCount === "number")).toBe(
      true,
    );
  });

  it("keeps overlap between adjacent chunks", () => {
    const words = Array.from({ length: 120 }, (_, index) => `word${index}`);
    const text = words.join(" ");
    const chunks = createChunks(text, {
      chunkSize: 30,
      chunkOverlap: 8,
      strategy: "fixed",
    });

    expect(chunks.length).toBeGreaterThan(1);
    expect(applyChunkOverlapInvariant(chunks, 8)).toBe(true);
  });

  it("rejects overlap greater than or equal to chunk size", () => {
    expect(() =>
      createChunks("hello world", { chunkSize: 10, chunkOverlap: 10 }),
    ).toThrow(/chunkOverlap/);
  });
});
