import { generateText } from "ai";
import { getAiProvider } from "@/lib/ai/provider";
import { estimateTokens } from "@/lib/ai/token-estimation";
import type { Citation, GenerationResult, PromptParts } from "@/types";
import { AppError } from "@/lib/utils/errors";

function extractCitationsFromResponse(
  response: string,
  available: Citation[],
): Citation[] {
  if (available.length === 0) return [];

  const cited = new Set<number>();
  const regex = /\[Source\s+(\d+)\]/gi;
  let match: RegExpExecArray | null = regex.exec(response);
  while (match) {
    const index = Number(match[1]);
    if (!Number.isNaN(index)) cited.add(index);
    match = regex.exec(response);
  }

  if (cited.size === 0) {
    return available;
  }

  return available.filter((citation) => cited.has(citation.sourceIndex));
}

function mockGenerate(prompt: PromptParts): string {
  const evidence = prompt.evidence.trim();
  if (!evidence) {
    return (
      "I do not have external evidence for this question. " +
      "Based only on general knowledge, I cannot reliably answer without sources. " +
      "Enable RAG retrieval or provide document context for a grounded answer."
    );
  }

  if (
    evidence.includes("NO_AUTHORISED_EVIDENCE") ||
    evidence.toLowerCase().includes("no authorised evidence")
  ) {
    return "I do not have authorised evidence to answer this question.";
  }

  const sourceMatch = evidence.match(
    /\[SOURCE\s+(\d+)\][\s\S]*?Content:\s*([\s\S]*?)(?=\n\[SOURCE\s+\d+\]|$)/i,
  );
  const snippet = (sourceMatch?.[2] ?? evidence).replace(/\s+/g, " ").trim().slice(0, 320);
  const sourceIndex = sourceMatch?.[1] ?? "1";

  return (
    `Based on the provided evidence, ${snippet} ` +
    `[Source ${sourceIndex}]`
  );
}

export async function generateFromPrompt(options: {
  prompt: PromptParts;
  model?: string;
  citations?: Citation[];
}): Promise<GenerationResult> {
  const provider = getAiProvider();
  const model = options.model ?? provider.generationModel;
  const started = Date.now();

  try {
    let response: string;

    if (provider.kind === "mock" || !provider.openai) {
      response = mockGenerate(options.prompt);
    } else {
      const result = await generateText({
        model: provider.openai(model),
        system: options.prompt.system,
        prompt: [options.prompt.evidence, options.prompt.user]
          .filter(Boolean)
          .join("\n\n"),
      });
      response = result.text;
    }

    const latencyMs = Date.now() - started;
    const citations = extractCitationsFromResponse(
      response,
      options.citations ?? [],
    );

    return {
      response,
      model,
      promptTokenEstimate: options.prompt.tokenEstimate,
      completionTokenEstimate: estimateTokens(response),
      latencyMs,
      citations,
      prompt: options.prompt,
    };
  } catch (error) {
    const latencyMs = Date.now() - started;
    if (error instanceof AppError) throw error;

    return {
      response: "",
      model,
      promptTokenEstimate: options.prompt.tokenEstimate,
      completionTokenEstimate: 0,
      latencyMs,
      citations: [],
      prompt: options.prompt,
      error: error instanceof Error ? error.message : "Generation failed",
    };
  }
}
