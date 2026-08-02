import {
  buildCagPrompt,
  CAG_SYSTEM_PROMPT,
  type CagPromptResult,
} from "@/lib/prompts/cag";
import type { PromptParts } from "@/types";

/** @deprecated Prefer CAG_SYSTEM_PROMPT from lib/prompts/cag */
export const FULL_CONTEXT_SYSTEM_PROMPT = CAG_SYSTEM_PROMPT;

export function buildFullContextPrompt(options: {
  question: string;
  documentTitle: string;
  documentText: string;
  documentId?: string;
  tokenLimit?: number;
}): PromptParts & Partial<CagPromptResult> {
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
