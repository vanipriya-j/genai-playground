import { expect, test } from "@playwright/test";
import path from "path";

test.describe("Milestone 1 happy path", () => {
  test("create KB, ingest markdown, compare LLM vs RAG", async ({ page }) => {
    test.setTimeout(90_000);

    await page.goto("/knowledge-bases");
    await expect(page.getByRole("heading", { name: "Knowledge Bases" })).toBeVisible();

    const nameInput = page.locator("#kb-name");
    await nameInput.fill("E2E Incident KB");
    await expect(nameInput).toHaveValue("E2E Incident KB");
    await page.locator("#kb-description").fill("Playwright seeded knowledge base");

    const createButton = page.getByRole("button", { name: /Create knowledge base/i });
    await expect(createButton).toBeEnabled();
    await createButton.click();
    await expect(page.getByText(/Step 1 done/i)).toBeVisible();
    await expect(page.locator("#knowledge-base")).toHaveValue(/.+/);
    await page.locator("#knowledge-base").selectOption({ label: "E2E Incident KB" });

    const fixture = path.join(
      process.cwd(),
      "datasets/incident-management/p1-incident-runbook-v2.md",
    );
    await page.locator("#file").setInputFiles(fixture);
    await page.locator("#title").fill("P1 Incident Runbook v2");
    await page.getByRole("button", { name: /Upload, chunk, embed, store/i }).click();
    await expect(page.getByText(/Ingested \d+ chunks/i)).toBeVisible({
      timeout: 30_000,
    });

    await page.goto("/labs/llm-vs-rag");
    await expect(
      page.getByRole("heading", { name: "Vanilla LLM vs RAG" }),
    ).toBeVisible();
    await page.locator("#knowledge-base").selectOption({ label: "E2E Incident KB" });

    await page.locator("#query").fill("Who approves a P1 production rollback?");
    await page.locator("#topk").fill("3");
    await page.locator("#threshold").click({ clickCount: 3 });
    await page.locator("#threshold").pressSequentially("0.01");
    await page.getByRole("button", { name: /Compare LLM vs RAG/i }).click();

    await expect(page.getByText(/Request validation failed/i)).toHaveCount(0);
    await expect(page.getByText("Without retrieval")).toBeVisible();
    await expect(page.getByText("With retrieval (RAG)")).toBeVisible();
    await expect(page.getByText(/Rank 1/i)).toBeVisible({
      timeout: 30_000,
    });
    await expect(
      page.getByText(/Incident Commander|P1 Incident Runbook|ROLLBACK-OWNER-TOKEN/i).first(),
    ).toBeVisible({
      timeout: 30_000,
    });

    await page.getByRole("button", { name: "Inspect trace" }).first().click();
    await expect(page.getByText("Query Trace", { exact: true })).toBeVisible();
  });
});
