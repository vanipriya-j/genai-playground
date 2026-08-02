import { describe, expect, it } from "vitest";
import { estimateGenerationCost } from "@/lib/ai/cost-estimation";
import { formatUsd } from "@/lib/utils/money";

describe("cost estimation", () => {
  it("computes input/output/total from configurable per-1M pricing", () => {
    const cost = estimateGenerationCost({
      promptTokens: 1_000_000,
      completionTokens: 500_000,
      inputPer1M: 0.15,
      outputPer1M: 0.6,
      model: "test-model",
    });

    expect(cost.inputCostUsd).toBeCloseTo(0.15);
    expect(cost.outputCostUsd).toBeCloseTo(0.3);
    expect(cost.totalCostUsd).toBeCloseTo(0.45);
    expect(cost.pricing.model).toBe("test-model");
  });

  it("formats tiny USD amounts for classroom display", () => {
    expect(formatUsd(0)).toBe("$0.000000");
    expect(formatUsd(0.000001)).toMatch(/^\$/);
  });
});
