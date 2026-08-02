import { expect, test } from "@playwright/test";
import path from "path";

test.describe("Milestone 2 happy path", () => {
  test("ingest docs and run retrieval lab dense + A/B", async ({ page }) => {
    test.setTimeout(90_000);

    await page.goto("/knowledge-bases");
    await expect(page.getByRole("heading", { name: "Knowledge Bases" })).toBeVisible();

    await page.locator("#kb-name").fill("E2E Retrieval KB");
    await page.locator("#kb-description").fill("Playwright Milestone 2");
    await page.getByRole("button", { name: /Create knowledge base/i }).click();
    await expect(page.getByText(/Step 1 done/i)).toBeVisible();
    await page.locator("#knowledge-base").selectOption({ label: "E2E Retrieval KB" });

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

    await page.goto("/labs/retrieval");
    await expect(
      page.getByRole("heading", { name: "Retrieval Engineering" }),
    ).toBeVisible();
    await page.locator("#knowledge-base").selectOption({ label: "E2E Retrieval KB" });

    await page.locator("#retrieval-query").fill("Who approves a P1 production rollback?");
    await page.locator("#a-mode").selectOption("dense");
    await page.locator("#a-topk").fill("3");
    await page.locator("#a-threshold").click({ clickCount: 3 });
    await page.locator("#a-threshold").pressSequentially("0.01");
    await page.getByRole("button", { name: /^Run retrieval$/i }).click();

    await expect(page.getByText(/Request validation failed/i)).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Final evidence (Top K)" }),
    ).toBeVisible({
      timeout: 30_000,
    });
    await expect(
      page.getByRole("heading", { name: /Candidate pool/i }),
    ).toBeVisible();
    await expect(page.getByText(/Final\s*0|No chunks survived/i)).toHaveCount(0);
    await expect(
      page
        .getByText(/Incident Commander|ROLLBACK-OWNER-TOKEN|P1 Incident Runbook/i)
        .first(),
    ).toBeVisible();

    await page.getByRole("button", { name: "A/B compare" }).click();
    await page.locator("#b-mode").selectOption("keyword");
    await page.getByRole("button", { name: /Compare A\/B retrieval/i }).click();

    await expect(page.getByRole("heading", { name: "Config A" })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByRole("heading", { name: "Config B" })).toBeVisible();
    await expect(page.getByText("Final evidence (Top K)")).toHaveCount(2);

    await page.getByRole("button", { name: "Inspect trace" }).first().click();
    await expect(page.getByText("Query Trace", { exact: true })).toBeVisible();
    await expect(page.getByText("Retrieval scoreboard")).toBeVisible();
  });
});
