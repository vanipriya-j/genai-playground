import { estimateTokens } from "@/lib/ai/token-estimation";
import type { Citation, PromptParts, RetrievalResult } from "@/types";

export const RAG_SYSTEM_PROMPT = `You are a retrieval-augmented assistant in an engineering teaching lab.
Answer ONLY from the provided evidence.
If the evidence is insufficient, say that clearly.
Cite sources using [Source N] labels that match the evidence blocks.
Do not fabricate procedures, owners, or approval chains.
If sources conflict, mention the conflict and prefer active and newer document versions.
Never claim access to documents that were not provided as evidence.`;

export function formatEvidenceBlocks(
  results: RetrievalResult[],
): { evidence: string; citations: Citation[] } {
  const citations: Citation[] = [];
  const blocks = results.map((result, index) => {
    const sourceIndex = index + 1;
    const chunkIndex =
      typeof result.metadata.chunkIndex === "number"
        ? result.metadata.chunkIndex
        : index;

    citations.push({
      sourceIndex,
      documentId: result.documentId,
      documentTitle: result.documentTitle,
      chunkId: result.chunkId,
      chunkIndex,
      excerpt: result.content.slice(0, 240),
    });

    return [
      `[SOURCE ${sourceIndex}]`,
      `Document: ${result.documentTitle}`,
      `Chunk: ${chunkIndex}`,
      `Content: ${result.content}`,
    ].join("\n");
  });

  return {
    evidence: blocks.join("\n\n"),
    citations,
  };
}

export function buildRagPrompt(
  question: string,
  results: RetrievalResult[],
): PromptParts & { citations: Citation[] } {
  const { evidence, citations } =
    results.length > 0
      ? formatEvidenceBlocks(results)
      : {
          evidence:
            "NO_AUTHORISED_EVIDENCE\nNo authorised evidence was available for this question.",
          citations: [] as Citation[],
        };

  const system = RAG_SYSTEM_PROMPT;
  const user = `Question:\n${question}`;
  const evidenceSection = `Evidence:\n${evidence}`;
  const fullPrompt = [system, evidenceSection, user].join("\n\n");

  return {
    system,
    evidence: evidenceSection,
    user,
    fullPrompt,
    tokenEstimate: estimateTokens(fullPrompt),
    citations,
  };
}
