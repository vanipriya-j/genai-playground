import { normalizeScores, type KeywordHit } from "@/lib/retrieval/keyword-search";
import type { DenseHit } from "@/lib/retrieval/vector-search";
import type { ChunkRecord } from "@/types";

export interface HybridHit {
  chunk: ChunkRecord;
  similarityScore?: number;
  keywordScore?: number;
  combinedScore: number;
}

/**
 * combined score = denseWeight × normalized semantic score
 *                + keywordWeight × normalized keyword score
 */
export function hybridSearch(options: {
  denseHits: DenseHit[];
  keywordHits: KeywordHit[];
  denseWeight?: number;
  keywordWeight?: number;
  limit: number;
}): HybridHit[] {
  const denseWeight = options.denseWeight ?? 0.7;
  const keywordWeight = options.keywordWeight ?? 0.3;

  const byId = new Map<
    string,
    {
      chunk: ChunkRecord;
      similarityScore?: number;
      keywordScore?: number;
    }
  >();

  for (const hit of options.denseHits) {
    byId.set(hit.chunk.id, {
      chunk: hit.chunk,
      similarityScore: hit.similarityScore,
    });
  }

  for (const hit of options.keywordHits) {
    const existing = byId.get(hit.chunk.id);
    if (existing) {
      existing.keywordScore = hit.keywordScore;
    } else {
      byId.set(hit.chunk.id, {
        chunk: hit.chunk,
        keywordScore: hit.keywordScore,
      });
    }
  }

  const rows = [...byId.values()];
  const semanticNorm = normalizeScores(
    rows.map((row) => row.similarityScore ?? 0),
  );
  const keywordNorm = normalizeScores(rows.map((row) => row.keywordScore ?? 0));

  return rows
    .map((row, index) => ({
      chunk: row.chunk,
      similarityScore: row.similarityScore,
      keywordScore: row.keywordScore,
      combinedScore:
        denseWeight * (semanticNorm[index] ?? 0) +
        keywordWeight * (keywordNorm[index] ?? 0),
    }))
    .sort((a, b) => b.combinedScore - a.combinedScore)
    .slice(0, options.limit);
}

export function calculateHybridScore(options: {
  normalizedSemantic: number;
  normalizedKeyword: number;
  denseWeight?: number;
  keywordWeight?: number;
}): number {
  const denseWeight = options.denseWeight ?? 0.7;
  const keywordWeight = options.keywordWeight ?? 0.3;
  return (
    denseWeight * options.normalizedSemantic +
    keywordWeight * options.normalizedKeyword
  );
}
