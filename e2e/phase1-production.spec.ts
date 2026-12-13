import { expect, test } from "@playwright/test";
import { createProduction, createTestAccount, signUp } from "./support/app";

test.describe("Phase 1 — account and production workspace", () => {
  test("signs up and creates a production workspace", async ({ page }) => {
    const account = createTestAccount("phase1");
    await signUp(page, account);

    const productionName = `E2E Production ${Date.now()}`;
    const productionId = await createProduction(page, productionName);

    await expect(
      page.getByRole("navigation", {
        name: "Production management navigation",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Shooting", exact: true }),
    ).toBeVisible();

    await page.goto("/productions");
    await expect(
      page.getByRole("link", { name: new RegExp(productionName) }),
    ).toBeVisible();

    expect(productionId).toMatch(/^[0-9a-f-]{36}$/);
  });
});
