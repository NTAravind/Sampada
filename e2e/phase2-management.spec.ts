import { expect, test } from "@playwright/test";
import { createProduction, createTestAccount, signUp } from "./support/app";

test.describe("Phase 2 — production management", () => {
  test.beforeEach(async ({ page }) => {
    page.on("dialog", (dialog) => {
      void dialog.accept();
    });
  });

  test("adds a crew member and a task to the production", async ({ page }) => {
    const account = createTestAccount("phase2");
    await signUp(page, account);

    const productionId = await createProduction(
      page,
      `E2E Management ${Date.now()}`,
    );

    // Crew directory
    await page.goto(`/productions/${productionId}/crew`);
    await page.getByRole("button", { name: "Add crew member" }).click();
    await page.getByLabel("Name").fill("Ravi Kumar");
    await page.getByLabel("Job title").fill("Director of Photography");
    await page.getByLabel("Department", { exact: true }).selectOption("CAMERA");
    await page.getByRole("button", { name: "Add crew member" }).last().click();
    await expect(page.getByText("Ravi Kumar").first()).toBeVisible();

    // Task board
    await page.goto(`/productions/${productionId}/tasks`);
    await page.getByRole("button", { name: "Add task" }).click();
    await page.getByLabel("Title").fill("Load the camera package");
    await page
      .getByLabel("Description")
      .fill("Prep the A-camera package for the dawn unit.");
    await page.getByRole("button", { name: "Add task" }).last().click();
    await expect(
      page.getByRole("heading", { name: "Load the camera package" }),
    ).toBeVisible();
  });
});
