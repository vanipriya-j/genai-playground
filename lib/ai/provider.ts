import { createOpenAI, type OpenAIProvider } from "@ai-sdk/openai";
import { getConfig } from "@/lib/config";

export type ProviderKind = "openai" | "mock";

export interface AiProviderBundle {
  kind: ProviderKind;
  openai?: OpenAIProvider;
  generationModel: string;
  embeddingModel: string;
  embeddingDimensions: number;
}

export function getAiProvider(): AiProviderBundle {
  const config = getConfig();

  if (config.aiProvider === "mock") {
    return {
      kind: "mock",
      generationModel: config.GENERATION_MODEL,
      embeddingModel: config.EMBEDDING_MODEL,
      embeddingDimensions: config.EMBEDDING_DIMENSIONS,
    };
  }

  const openai = createOpenAI({
    apiKey: config.OPENAI_API_KEY,
    baseURL: config.OPENAI_BASE_URL,
  });

  return {
    kind: "openai",
    openai,
    generationModel: config.GENERATION_MODEL,
    embeddingModel: config.EMBEDDING_MODEL,
    embeddingDimensions: config.EMBEDDING_DIMENSIONS,
  };
}
