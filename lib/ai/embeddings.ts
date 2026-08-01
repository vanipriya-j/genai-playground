import { embed, embedMany } from "ai";
import { getAiProvider } from "@/lib/ai/provider";
import { AppError } from "@/lib/utils/errors";

const DEFAULT_BATCH_SIZE = 32;

function hashToken(token: string): number {
  let hash = 2166136261;
  for (let i = 0; i < token.length; i += 1) {
    hash ^= token.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Deterministic mock embeddings for tests and local development without API keys.
 * Uses hashed bag-of-words features so semantically similar short texts tend to
 * score higher than unrelated ones.
 */
export function createMockEmbedding(
  text: string,
  dimensions: number,
): number[] {
  const vector = new Array<number>(dimensions).fill(0);
  const tokens = text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

  if (tokens.length === 0) {
    vector[0] = 1;
    return vector;
  }

  for (const token of tokens) {
    const index = hashToken(token) % dimensions;
    vector[index] += 1;
    const neighbor = (index + 1) % dimensions;
    vector[neighbor] += 0.35;
  }

  const norm = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
  if (norm === 0) return vector;
  return vector.map((value) => value / norm);
}

export async function embedText(text: string): Promise<number[]> {
  const provider = getAiProvider();

  if (provider.kind === "mock" || !provider.openai) {
    return createMockEmbedding(text, provider.embeddingDimensions);
  }

  try {
    const result = await embed({
      model: provider.openai.embedding(provider.embeddingModel),
      value: text,
    });
    return result.embedding;
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown";
    throw new AppError(
      "EMBEDDING_FAILED",
      `Failed to generate embedding: ${reason}`,
      502,
      { reason },
    );
  }
}

export async function embedTexts(
  texts: string[],
  batchSize = DEFAULT_BATCH_SIZE,
): Promise<number[][]> {
  if (texts.length === 0) return [];

  const provider = getAiProvider();

  if (provider.kind === "mock" || !provider.openai) {
    return texts.map((text) =>
      createMockEmbedding(text, provider.embeddingDimensions),
    );
  }

  const embeddings: number[][] = [];

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    try {
      const result = await embedMany({
        model: provider.openai.embedding(provider.embeddingModel),
        values: batch,
      });
      embeddings.push(...result.embeddings);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown";
      throw new AppError(
        "EMBEDDING_BATCH_FAILED",
        `Failed to generate embeddings for document chunks: ${reason}`,
        502,
        {
          batchStart: i,
          batchSize: batch.length,
          reason,
        },
      );
    }
  }

  return embeddings;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) {
    return 0;
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i += 1) {
    dot += a[i]! * b[i]!;
    normA += a[i]! * a[i]!;
    normB += b[i]! * b[i]!;
  }

  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}
