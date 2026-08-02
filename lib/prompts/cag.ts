import { estimateTokens, exceedsTokenLimit } from "@/lib/ai/token-estimation";
import { getConfig } from "@/lib/config";
import type { PromptParts } from "@/types";
import { AppError } from "@/lib/utils/errors";

export const CAG_SYSTEM_PROMPT = `You are an assistant performing context-augmented generation (CAG), also called full-context generation.
Use ONLY the provided document context below.
Cite document titles when making claims.
If the provided documents do not contain the answer, say that the context is insufficient.
Do not confuse this mode with semantic caching or retrieval-augmented generation.`;

export interface CagDocumentInput {
  id: string;
  title: string;
  text: string;
}

export interface CagPromptResult extends PromptParts {
  documentCount: number;
  documentIds: string[];
  documentTitles: string[];
  contextTokenEstimate: number;
}

export function buildCagPrompt(options: {
  question: string;
  documents: CagDocumentInput[];
  tokenLimit?: number;
}): CagPromptResult {
  if (options.documents.length === 0) {
    throw new AppError(
      "DOCUMENT_REQUIRED",
      "Context-augmented generation requires at least one document",
      400,
    );
  }

  const limit = options.tokenLimit ?? getConfig().FULL_CONTEXT_TOKEN_LIMIT;
  const sections = options.documents.map((document, index) =>
    [
      `[DOCUMENT ${index + 1}]`,
      `Title: ${document.title}`,
      `Id: ${document.id}`,
      "Content:",
      document.text,
    ].join("\n"),
  );
  const evidence = ["Document context (full injection):", ...sections].join(
    "\n\n",
  );
  const contextTokenEstimate = estimateTokens(evidence);

  if (exceedsTokenLimit(evidence, limit)) {
    throw new AppError(
      "FULL_CONTEXT_TOKEN_LIMIT",
      `CAG cannot inject the selected context because it is too large (${contextTokenEstimate} estimated tokens; limit ${limit}). Select fewer documents or use RAG.`,
      413,
      {
        documentTokens: contextTokenEstimate,
        documentCount: options.documents.length,
        limit,
        recommendation: "rag",
      },
    );
  }

  const system = CAG_SYSTEM_PROMPT;
  const user = `Question:\n${options.question}`;
  const fullPrompt = [system, evidence, user].join("\n\n");

  return {
    system,
    evidence,
    user,
    fullPrompt,
    tokenEstimate: estimateTokens(fullPrompt),
    documentCount: options.documents.length,
    documentIds: options.documents.map((document) => document.id),
    documentTitles: options.documents.map((document) => document.title),
    contextTokenEstimate,
  };
}

/** Backward-compatible single-document helper used by existing full-context callers. */
export function buildFullContextPromptFromDocuments(options: {
  question: string;
  documentTitle: string;
  documentText: string;
  documentId?: string;
  tokenLimit?: number;
}): CagPromptResult {
  return buildCagPrompt({
    question: options.question,
    tokenLimit: options.tokenLimit,
    documents: [
      {
        id: options.documentId ?? "single-document",
        title: options.documentTitle,
        text: options.documentText,
      },
    ],
  });
}
