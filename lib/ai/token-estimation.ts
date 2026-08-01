/**
 * Approximate token estimation using a characters/4 heuristic.
 * Good enough for teaching and guardrails without a tokenizer dependency.
 */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  const normalized = text.trim();
  if (!normalized) return 0;
  return Math.max(1, Math.ceil(normalized.length / 4));
}

export function estimateMessagesTokens(
  parts: Array<{ role: string; content: string }>,
): number {
  return parts.reduce((sum, part) => {
    return sum + estimateTokens(part.role) + estimateTokens(part.content) + 4;
  }, 0);
}

export function exceedsTokenLimit(text: string, limit: number): boolean {
  return estimateTokens(text) > limit;
}
