import { describe, expect, it } from "vitest";
import { buildCagPrompt } from "@/lib/prompts/cag";
import { AppError } from "@/lib/utils/errors";

describe("CAG prompt construction", () => {
  it("injects multiple documents into one evidence block", () => {
    const prompt = buildCagPrompt({
      question: "Who approves rollback?",
      documents: [
        {
          id: "d1",
          title: "Runbook",
          text: "Incident Commander approves rollback.",
        },
        {
          id: "d2",
          title: "Deployment",
          text: "Deployments happen weekdays 10-16.",
        },
      ],
    });

    expect(prompt.documentCount).toBe(2);
    expect(prompt.evidence).toContain("[DOCUMENT 1]");
    expect(prompt.evidence).toContain("[DOCUMENT 2]");
    expect(prompt.evidence).toContain("Incident Commander");
    expect(prompt.fullPrompt).toContain("Question");
    expect(prompt.tokenEstimate).toBeGreaterThan(0);
    expect(prompt.contextTokenEstimate).toBeGreaterThan(0);
  });

  it("rejects empty document sets", () => {
    expect(() =>
      buildCagPrompt({
        question: "q",
        documents: [],
      }),
    ).toThrow(AppError);
  });

  it("enforces token limit on combined context", () => {
    expect(() =>
      buildCagPrompt({
        question: "q",
        tokenLimit: 20,
        documents: [
          {
            id: "d1",
            title: "Huge",
            text: "token ".repeat(200),
          },
        ],
      }),
    ).toThrow(/too large/i);
  });
});
