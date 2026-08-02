import { expect, test } from "@playwright/test";
import path from "path";

test.describe("Milestone 3 happy path", () => {
  test("ingest docs and compare RAG vs CAG", async ({ page }) => {
    test.setTimeout(120_000);

    await page.goto("/knowledge-bases");
    await expect(page.getByRole("heading", { name: "Knowledge Bases" })).toBeVisible();

    await page.locator("#kb-name").fill("E2E Context KB");
    await page.locator("#kb-description").fill("Playwright Milestone 3");
    await page.getByRole("button", { name: /Create knowledge base/i }).click();
    await expect(page.getByText(/Step 1 done/i)).toBeVisible();
    await page.locator("#knowledge-base").selectOption({ label: "E2E Context KB" });

    const runbook = path.join(
      process.cwd(),
      "datasets/incident-management/p1-incident-runbook-v2.md",
    );
    const deployment = path.join(
      process.cwd(),
      "datasets/incident-management/deployment-policy.md",
    );

    await page.locator("#file").setInputFiles(runbook);
    await page.locator("#title").fill("P1 Incident Runbook v2");
    await page.getByRole("button", { name: /Upload, chunk, embed, store/i }).click();
    await expect(page.getByText(/Ingested \d+ chunks/i)).toBeVisible({
      timeout: 30_000,
    });

    await page.locator("#file").setInputFiles(deployment);
    await page.locator("#title").fill("Deployment Policy");
    await page.getByRole("button", { name: /Upload, chunk, embed, store/i }).click();
    await expect(page.getByText(/Ingested \d+ chunks/i)).toBeVisible({
      timeout: 30_000,
    });

    await page.goto("/labs/cag-vs-rag");
    await expect(
      page.getByRole("heading", { name: "Context Engineering" }),
    ).toBeVisible();
    await page.locator("#knowledge-base").selectOption({ label: "E2E Context KB" });

    await page.getByRole("button", { name: "Multiple policies" }).click();
    await page.locator("#cag-query").fill("Who approves a P1 production rollback?");
    await page.locator("#cag-topk").fill("3");
    await page.locator("#cag-threshold").click({ clickCount: 3 });
    await page.locator("#cag-threshold").pressSequentially("0.01");

    await page.getByRole("button", { name: /Compare RAG vs CAG/i }).click();

    await expect(page.getByText(/Request validation failed/i)).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Retrieval-Augmented Generation" }),
    ).toBeVisible({ timeout: 45_000 });
    await expect(
      page.getByRole("heading", { name: "Context-Augmented Generation" }),
    ).toBeVisible();
    await expect(page.getByText("Prompt size visualisation")).toBeVisible();
    await expect(page.getByText(/RAG prompt/i).first()).toBeVisible();
    await expect(page.getByText(/CAG prompt/i).first()).toBeVisible();
    await expect(page.getByText(/View exact prompt/i).first()).toBeVisible();

    await page.getByRole("button", { name: "Inspect trace" }).first().click();
    await expect(page.getByText("Query Trace", { exact: true })).toBeVisible();
    await expect(page.getByText("Context metrics")).toBeVisible();
  });
});
