import { estimateTokens, exceedsTokenLimit } from "@/lib/ai/token-estimation";
import { getConfig } from "@/lib/config";
import type { PromptParts } from "@/types";
import { AppError } from "@/lib/utils/errors";

export const FULL_CONTEXT_SYSTEM_PROMPT = `You are an assistant performing full-context generation (sometimes called context-augmented generation / CAG).
Use the entire provided document as context.
Cite the document title when making claims.
If the document does not contain the answer, say so.
Do not confuse this mode with semantic caching.`;

export function buildFullContextPrompt(options: {
  question: string;
  documentTitle: string;
  documentText: string;
  tokenLimit?: number;
}): PromptParts {
  const limit = options.tokenLimit ?? getConfig().FULL_CONTEXT_TOKEN_LIMIT;
  const documentTokens = estimateTokens(options.documentText);

  if (exceedsTokenLimit(options.documentText, limit)) {
    throw new AppError(
      "FULL_CONTEXT_TOKEN_LIMIT",
      `Full-context mode cannot be used because the document is too large (${documentTokens} estimated tokens; limit ${limit}). Use RAG mode instead.`,
      413,
      {
        documentTokens,
        limit,
        recommendation: "rag",
      },
    );
  }

  const system = FULL_CONTEXT_SYSTEM_PROMPT;
  const evidence = [
    "Document context:",
    `Title: ${options.documentTitle}`,
    options.documentText,
  ].join("\n");
  const user = `Question:\n${options.question}`;
  const fullPrompt = [system, evidence, user].join("\n\n");

  return {
    system,
    evidence,
    user,
    fullPrompt,
    tokenEstimate: estimateTokens(fullPrompt),
  };
}
