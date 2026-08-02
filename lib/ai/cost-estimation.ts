import { getConfig } from "@/lib/config";

export interface CostEstimate {
  promptTokens: number;
  completionTokens: number;
  inputCostUsd: number;
  outputCostUsd: number;
  totalCostUsd: number;
  pricing: {
    model: string;
    inputPer1M: number;
    outputPer1M: number;
  };
}

export function estimateGenerationCost(options: {
  promptTokens: number;
  completionTokens: number;
  model?: string;
  inputPer1M?: number;
  outputPer1M?: number;
}): CostEstimate {
  const config = getConfig();
  const inputPer1M =
    options.inputPer1M ?? config.MODEL_INPUT_COST_PER_1M_TOKENS;
  const outputPer1M =
    options.outputPer1M ?? config.MODEL_OUTPUT_COST_PER_1M_TOKENS;
  const model = options.model ?? config.GENERATION_MODEL;

  const inputCostUsd = (options.promptTokens / 1_000_000) * inputPer1M;
  const outputCostUsd = (options.completionTokens / 1_000_000) * outputPer1M;

  return {
    promptTokens: options.promptTokens,
    completionTokens: options.completionTokens,
    inputCostUsd,
    outputCostUsd,
    totalCostUsd: inputCostUsd + outputCostUsd,
    pricing: {
      model,
      inputPer1M,
      outputPer1M,
    },
  };
}

