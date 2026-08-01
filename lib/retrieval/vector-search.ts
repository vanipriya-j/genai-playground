import { cosineSimilarity } from "@/lib/ai/embeddings";
import type { ChunkRecord } from "@/types";

export interface DenseHit {
  chunk: ChunkRecord;
  similarityScore: number;
}

export function denseSearch(options: {
  queryEmbedding: number[];
  chunks: ChunkRecord[];
  limit: number;
  similarityThreshold?: number;
}): DenseHit[] {
  const threshold = options.similarityThreshold ?? 0;

  const scored = options.chunks
    .filter((chunk) => Array.isArray(chunk.embedding) && chunk.embedding.length > 0)
    .map((chunk) => ({
      chunk,
      similarityScore: cosineSimilarity(
        options.queryEmbedding,
        chunk.embedding as number[],
      ),
    }))
    .filter((hit) => hit.similarityScore >= threshold)
    .sort((a, b) => b.similarityScore - a.similarityScore);

  return scored.slice(0, options.limit);
}

export function applySimilarityThreshold(
  hits: DenseHit[],
  threshold: number,
): DenseHit[] {
  return hits.filter((hit) => hit.similarityScore >= threshold);
}
