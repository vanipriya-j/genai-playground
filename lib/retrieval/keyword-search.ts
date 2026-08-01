import type { ChunkRecord } from "@/types";

export interface KeywordHit {
  chunk: ChunkRecord;
  keywordScore: number;
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1);
}

/**
 * Lightweight keyword scoring used by the memory store and as a portable
 * fallback. Supabase mode can additionally use Postgres FTS via RPC later.
 */
export function keywordSearch(options: {
  query: string;
  chunks: ChunkRecord[];
  limit: number;
}): KeywordHit[] {
  const queryTokens = tokenize(options.query);
  if (queryTokens.length === 0) return [];

  const scored = options.chunks
    .map((chunk) => {
      const contentTokens = tokenize(chunk.content);
      if (contentTokens.length === 0) {
        return { chunk, keywordScore: 0 };
      }

      const contentSet = new Set(contentTokens);
      let overlap = 0;
      for (const token of queryTokens) {
        if (contentSet.has(token)) overlap += 1;
      }

      // TF-style boost for repeated terms.
      let tfBoost = 0;
      for (const token of queryTokens) {
        const count = contentTokens.filter((item) => item === token).length;
        tfBoost += count;
      }

      const keywordScore =
        overlap / queryTokens.length + tfBoost / (contentTokens.length + 1);

      return { chunk, keywordScore };
    })
    .filter((hit) => hit.keywordScore > 0)
    .sort((a, b) => b.keywordScore - a.keywordScore);

  return scored.slice(0, options.limit);
}

export function normalizeScores(values: number[]): number[] {
  if (values.length === 0) return [];
  const max = Math.max(...values);
  const min = Math.min(...values);
  if (max === min) {
    return values.map(() => (max > 0 ? 1 : 0));
  }
  return values.map((value) => (value - min) / (max - min));
}
