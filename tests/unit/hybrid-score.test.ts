import { describe, expect, it } from "vitest";
import { calculateHybridScore, hybridSearch } from "@/lib/retrieval/hybrid-search";
import { applySimilarityThreshold } from "@/lib/retrieval/vector-search";
import type { ChunkRecord } from "@/types";

function chunk(id: string, content: string): ChunkRecord {
  return {
    id,
    document_id: "doc",
    knowledge_base_id: "kb",
    chunk_index: 0,
    content,
    token_count: 10,
    metadata: {},
    embedding: [1, 0, 0],
    created_at: new Date().toISOString(),
  };
}

describe("hybrid scoring", () => {
  it("uses 0.7/0.3 defaults", () => {
    expect(
      calculateHybridScore({
        normalizedSemantic: 1,
        normalizedKeyword: 0,
      }),
    ).toBeCloseTo(0.7);
  });

  it("combines dense and keyword candidates", () => {
    const a = chunk("a", "rollback incident commander");
    const b = chunk("b", "finance approval threshold");

    const results = hybridSearch({
      denseHits: [
        { chunk: a, similarityScore: 0.9 },
        { chunk: b, similarityScore: 0.2 },
      ],
      keywordHits: [
        { chunk: b, keywordScore: 0.8 },
        { chunk: a, keywordScore: 0.1 },
      ],
      limit: 2,
    });

    expect(results).toHaveLength(2);
    expect(results[0]?.combinedScore).toBeGreaterThan(0);
  });
});

describe("similarity threshold filtering", () => {
  it("removes hits below threshold", () => {
    const filtered = applySimilarityThreshold(
      [
        { chunk: chunk("a", "a"), similarityScore: 0.8 },
        { chunk: chunk("b", "b"), similarityScore: 0.1 },
      ],
      0.2,
    );
    expect(filtered).toHaveLength(1);
    expect(filtered[0]?.chunk.id).toBe("a");
  });
});
