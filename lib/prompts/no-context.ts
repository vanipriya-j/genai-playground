import { estimateTokens } from "@/lib/ai/token-estimation";
import type { PromptParts } from "@/types";

export const NO_CONTEXT_SYSTEM_PROMPT = `You are an assistant in an engineering teaching lab.
Answer the user's question using only your general model knowledge.
Do not invent citations or pretend you retrieved documents.
If you are uncertain, say so clearly.`;

export function buildNoContextPrompt(question: string): PromptParts {
  const system = NO_CONTEXT_SYSTEM_PROMPT;
  const evidence = "";
  const user = `Question:\n${question}`;
  const fullPrompt = [system, user].join("\n\n");

  return {
    system,
    evidence,
    user,
    fullPrompt,
    tokenEstimate: estimateTokens(fullPrompt),
  };
}
