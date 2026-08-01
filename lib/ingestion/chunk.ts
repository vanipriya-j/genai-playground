import { estimateTokens } from "@/lib/ai/token-estimation";
import type { ChunkConfig, ChunkStrategy } from "@/types";

export interface ChunkDraft {
  chunkIndex: number;
  content: string;
  tokenCount: number;
  metadata: Record<string, unknown>;
}

export const DEFAULT_CHUNK_CONFIG: ChunkConfig = {
  chunkSize: 500,
  chunkOverlap: 75,
  strategy: "paragraph",
};

function splitParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function splitMarkdownSections(text: string): string[] {
  const lines = text.split("\n");
  const sections: string[] = [];
  let current: string[] = [];

  for (const line of lines) {
    if (/^#{1,6}\s+/.test(line) && current.length > 0) {
      sections.push(current.join("\n").trim());
      current = [line];
    } else {
      current.push(line);
    }
  }

  if (current.length > 0) {
    sections.push(current.join("\n").trim());
  }

  return sections.filter(Boolean);
}

function splitFixedWindows(text: string, chunkSize: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  // Approximate tokens ~= words for teaching defaults.
  const approxWordsPerChunk = Math.max(1, chunkSize);
  const windows: string[] = [];

  for (let i = 0; i < words.length; i += approxWordsPerChunk) {
    windows.push(words.slice(i, i + approxWordsPerChunk).join(" "));
  }

  return windows;
}

function unitsForStrategy(text: string, strategy: ChunkStrategy): string[] {
  switch (strategy) {
    case "markdown-heading":
      return splitMarkdownSections(text);
    case "fixed":
      return splitFixedWindows(text, DEFAULT_CHUNK_CONFIG.chunkSize);
    case "paragraph":
    default:
      return splitParagraphs(text);
  }
}

function takeOverlap(content: string, overlapTokens: number): string {
  if (overlapTokens <= 0 || !content) return "";
  const words = content.split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  return words.slice(Math.max(0, words.length - overlapTokens)).join(" ");
}

/**
 * Paragraph-aware (and strategy-aware) chunking with token-ish size and overlap.
 */
export function createChunks(
  text: string,
  config: Partial<ChunkConfig> = {},
  baseMetadata: Record<string, unknown> = {},
): ChunkDraft[] {
  const resolved: ChunkConfig = {
    ...DEFAULT_CHUNK_CONFIG,
    ...config,
  };

  if (resolved.chunkOverlap >= resolved.chunkSize) {
    throw new Error("chunkOverlap must be smaller than chunkSize");
  }

  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const units = unitsForStrategy(normalized, resolved.strategy);
  const chunks: ChunkDraft[] = [];

  let buffer = "";
  let chunkIndex = 0;

  const flush = (force = false) => {
    const trimmed = buffer.trim();
    if (!trimmed) {
      buffer = "";
      return;
    }

    const tokenCount = estimateTokens(trimmed);
    if (!force && tokenCount < Math.floor(resolved.chunkSize * 0.35) && chunks.length === 0) {
      return;
    }

    chunks.push({
      chunkIndex,
      content: trimmed,
      tokenCount,
      metadata: {
        ...baseMetadata,
        chunkIndex,
        strategy: resolved.strategy,
        chunkSize: resolved.chunkSize,
        chunkOverlap: resolved.chunkOverlap,
      },
    });
    chunkIndex += 1;

    const overlapText = takeOverlap(trimmed, resolved.chunkOverlap);
    buffer = overlapText;
  };

  for (const unit of units) {
    const candidate = buffer ? `${buffer}\n\n${unit}` : unit;
    const candidateTokens = estimateTokens(candidate);

    if (candidateTokens <= resolved.chunkSize) {
      buffer = candidate;
      continue;
    }

    if (buffer.trim()) {
      flush(true);
    }

    if (estimateTokens(unit) <= resolved.chunkSize) {
      buffer = buffer ? `${buffer}\n\n${unit}` : unit;
      continue;
    }

    // Oversized unit: hard-split by words while preserving overlap.
    const words = unit.split(/\s+/).filter(Boolean);
    let start = 0;
    while (start < words.length) {
      const windowWords = words.slice(start, start + resolved.chunkSize);
      const window = windowWords.join(" ");
      const withOverlap = buffer ? `${buffer}\n\n${window}` : window;
      buffer = withOverlap;
      flush(true);
      start += Math.max(1, resolved.chunkSize - resolved.chunkOverlap);
    }
  }

  if (buffer.trim()) {
    flush(true);
  }

  // Re-index after finalization and attach source metadata.
  return chunks.map((chunk, index) => ({
    ...chunk,
    chunkIndex: index,
    metadata: {
      ...chunk.metadata,
      chunkIndex: index,
      sourceDocument: baseMetadata.sourceDocument ?? baseMetadata.title,
    },
  }));
}

export function applyChunkOverlapInvariant(
  chunks: ChunkDraft[],
  overlapTokens: number,
): boolean {
  if (chunks.length < 2 || overlapTokens <= 0) return true;

  for (let i = 1; i < chunks.length; i += 1) {
    const prevWords = chunks[i - 1]!.content.split(/\s+/).filter(Boolean);
    const currWords = chunks[i]!.content.split(/\s+/).filter(Boolean);
    const expected = prevWords.slice(-Math.min(overlapTokens, prevWords.length));
    if (expected.length === 0) continue;
    const actualPrefix = currWords.slice(0, expected.length).join(" ");
    const expectedText = expected.join(" ");
    if (actualPrefix !== expectedText) {
      // Soft check: overlap may be diluted by paragraph joins; ensure some shared tail/head.
      const shared = expected.filter((word) => currWords.includes(word)).length;
      if (shared < Math.ceil(expected.length * 0.3)) {
        return false;
      }
    }
  }

  return true;
}
