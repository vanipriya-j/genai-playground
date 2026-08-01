import { expect, test } from "@playwright/test";
import path from "path";

test.describe("Milestone 1 happy path", () => {
  test("create KB, ingest markdown, compare LLM vs RAG", async ({ page }) => {
    await page.goto("/knowledge-bases");

    await page.getByLabel("Name").fill("E2E Incident KB");
    await page.getByLabel("Description").fill("Playwright seeded knowledge base");
    await page.getByRole("button", { name: "Create" }).click();
    await expect(page.getByText(/Created knowledge base/i)).toBeVisible();

    const fixture = path.join(
      process.cwd(),
      "datasets/incident-management/p1-incident-runbook-v2.md",
    );
    await page.getByLabel("Source file (TXT / Markdown)").setInputFiles(fixture);
    await page.getByLabel("Document title").fill("P1 Incident Runbook v2");
    await page.getByRole("button", { name: /Upload, chunk, embed, store/i }).click();
    await expect(page.getByText(/Ingested \d+ chunks/i)).toBeVisible({
      timeout: 30_000,
    });

    await page.goto("/labs/llm-vs-rag");
    await page.getByLabel("User question").fill(
      "Who approves a P1 production rollback?",
    );
    await page.getByLabel("Top K").fill("3");
    await page.getByRole("button", { name: /Compare LLM vs RAG/i }).click();

    await expect(page.getByText("Without retrieval")).toBeVisible();
    await expect(page.getByText("With retrieval (RAG)")).toBeVisible();
    await expect(page.getByText(/Retrieved chunks/i)).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByText(/Incident Commander/i).first()).toBeVisible({
      timeout: 30_000,
    });

    await page.getByRole("button", { name: "Inspect trace" }).first().click();
    await expect(page.getByText("Query Trace")).toBeVisible();
  });
});
