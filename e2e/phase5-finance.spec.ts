import { expect, test } from "@playwright/test";
import {
  createProduction,
  createScene,
  createTestAccount,
  signUp,
} from "./support/app";

/**
 * Creates a hybrid shot. The VFX sandbox only projects the hybrid and full-VFX
 * shots, so the shot has to use one of those production methods.
 */
async function createHybridShot(
  page: import("@playwright/test").Page,
  productionId: string,
  sceneNumber: string,
  slugline: string,
  shotNumber: string,
  description: string,
): Promise<void> {
  await page.goto(`/productions/${productionId}/shots`);
  await page.getByRole("button", { name: "Add shot" }).click();
  await page
    .getByLabel("Scene")
    .selectOption({ label: `${sceneNumber} · ${slugline}` });
  await page.getByLabel("Shot number").fill(shotNumber);
  await page.getByLabel("Description").fill(description);
  await page.getByLabel("Production method").selectOption("HYBRID");
  await page.getByRole("button", { name: "Add shot" }).last().click();

  await expect(page.getByRole("heading", { name: description })).toBeVisible();
}

test.describe("Phase 5 — finance workflow", () => {
  test("projects the VFX spend and manages the departmental budgets", async ({
    page,
  }) => {
    const account = createTestAccount("phase5-budget");
    await signUp(page, account);

    const productionId = await createProduction(
      page,
      `E2E Budget ${Date.now()}`,
    );
    await createScene(page, productionId, "01", "EXT. GHAT - DAWN");
    await createHybridShot(
      page,
      productionId,
      "01",
      "EXT. GHAT - DAWN",
      "01A",
      "Wide of the ghat at first light.",
    );

    await page.goto(`/productions/${productionId}/budget`);
    await expect(
      page.getByRole("heading", { name: "Budget", exact: true }),
    ).toBeVisible();
    await expect(page.getByText("VFX budget sandbox")).toBeVisible();

    // The seeded cap and the four default departments are visible.
    await expect(page.getByText("₹15,00,000").first()).toBeVisible();
    await expect(page.getByText("Marketing").first()).toBeVisible();

    // Raise the VFX cap.
    await page.getByRole("button", { name: "Edit cap" }).click();
    await page.getByLabel("VFX cap").fill("2000000");
    await page.getByRole("button", { name: "Save budget" }).click();
    await expect(page.getByText("₹20,00,000").first()).toBeVisible();

    // Attach a VFX estimate to the hybrid shot and check the projection.
    await page.getByLabel("Estimate").fill("500000");
    await page.getByRole("button", { name: "Save" }).first().click();
    await expect(page.getByText("₹5,00,000").first()).toBeVisible();
    await expect(page.getByText("₹15,00,000").first()).toBeVisible();

    // Add a departmental budget. The department name and its code are both
    // rendered, so the new row shows "VFX" twice.
    await page.getByRole("button", { name: "Add department" }).click();
    await page.getByLabel("Name").fill("VFX");
    await page.getByLabel("Code").fill("VFX");
    await page.getByLabel("Allocated amount").fill("1500000");
    await page.getByRole("button", { name: "Create department" }).click();
    await expect(page.getByText("VFX", { exact: true })).toHaveCount(2);
  });

  test("runs the expense claim through review and reimbursement", async ({
    page,
  }) => {
    const account = createTestAccount("phase5-expense");
    await signUp(page, account);

    const productionId = await createProduction(
      page,
      `E2E Expense ${Date.now()}`,
    );

    await page.goto(`/productions/${productionId}/expenses`);
    await expect(
      page.getByRole("heading", { name: "Expense claims", exact: true }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Submit claim" }).click();
    await page.getByLabel("Department").selectOption({ label: "Camera" });
    await page.getByLabel("Category").fill("Travel");
    await page.getByLabel("Amount").fill("1500");
    await page.getByLabel("Description").fill("Taxi to the location");
    await page.getByRole("button", { name: "Submit claim" }).last().click();

    const claim = page.getByRole("article").filter({ hasText: "Travel" });
    await expect(claim).toBeVisible();
    await expect(claim.getByText("Pending")).toBeVisible();

    // The reviewer approves and reimburses the claim.
    await claim.getByRole("button", { name: "Approve" }).click();
    await expect(claim.getByText("Approved")).toBeVisible();

    await claim.getByLabel("Reimbursement reference").fill("NEFT-2026-0001");
    await claim.getByRole("button", { name: "Mark reimbursed" }).click();
    await expect(claim.getByText("Reimbursed")).toBeVisible();
    await expect(claim.getByText("NEFT-2026-0001")).toBeVisible();

    // The approved spending is projected by the departmental budget.
    await page.goto(`/productions/${productionId}/budget`);
    await expect(page.getByText("₹1,500").first()).toBeVisible();
  });
});
