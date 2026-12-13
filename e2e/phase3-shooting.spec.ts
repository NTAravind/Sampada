import { expect, test } from "@playwright/test";
import {
  createProduction,
  createScene,
  createTestAccount,
  signUp,
} from "./support/app";

test.describe("Phase 3 — shooting workflow", () => {
  test.beforeEach(async ({ page }) => {
    // The shooting screen confirms destructive and approval actions.
    page.on("dialog", (dialog) => {
      void dialog.accept();
    });
  });

  test("creates a shot, records a take, and approves the shot", async ({
    page,
  }) => {
    const account = createTestAccount("phase3");
    await signUp(page, account);

    const productionId = await createProduction(
      page,
      `E2E Shooting ${Date.now()}`,
    );
    await createScene(page, productionId, "01", "EXT. GHAT - DAWN");

    await page.goto(`/productions/${productionId}/shots`);
    await expect(
      page.getByRole("heading", { name: "Shots and takes" }),
    ).toBeVisible();

    // Create a shot under the planning scene.
    await page.getByRole("button", { name: "Add shot" }).click();
    await page
      .getByLabel("Scene")
      .selectOption({ label: "01 · EXT. GHAT - DAWN" });
    await page.getByLabel("Shot number").fill("01A");
    await page
      .getByLabel("Description")
      .fill("Wide of the ghat at first light.");
    await page.getByLabel("Framing").fill("Extreme wide");
    await page.getByRole("button", { name: "Add shot" }).last().click();

    const shotHeading = page.getByRole("heading", {
      name: "Wide of the ghat at first light.",
    });
    await expect(shotHeading).toBeVisible();
    const shotRow = page
      .getByRole("article")
      .filter({ hasText: "Wide of the ghat at first light." });
    await expect(shotRow.getByText("Yet to shoot")).toBeVisible();

    // Record a take against the shot.
    await page.getByRole("button", { name: "Takes" }).click();
    await page.getByRole("button", { name: "Add take" }).click();
    await page.getByLabel("Clip filename").fill("ghat_dawn_t01.mp4");
    await page.getByLabel("Camera").fill("Camera A");
    await page.getByLabel("Take notes").fill("Clean take.");
    await page.getByRole("button", { name: "Add take" }).last().click();

    await expect(page.getByText("Take 1")).toBeVisible();
    await expect(page.getByText("ghat_dawn_t01.mp4")).toBeVisible();

    // Approve the shot against the take; the caller becomes the approver.
    await page.getByRole("button", { name: "Approve" }).click();
    await expect(shotRow.getByText("Final OK")).toBeVisible();
    await expect(shotRow.getByText("Final", { exact: true })).toBeVisible();
  });

  test("filters the shot list by shooting status", async ({ page }) => {
    const account = createTestAccount("phase3-filter");
    await signUp(page, account);

    const productionId = await createProduction(
      page,
      `E2E Shooting Filter ${Date.now()}`,
    );
    await createScene(page, productionId, "02", "INT. STUDIO - NIGHT");

    await page.goto(`/productions/${productionId}/shots`);
    await page.getByRole("button", { name: "Add shot" }).click();
    await page
      .getByLabel("Scene")
      .selectOption({ label: "02 · INT. STUDIO - NIGHT" });
    await page.getByLabel("Shot number").fill("02A");
    await page.getByLabel("Description").fill("Interior on the monitor.");
    await page.getByRole("button", { name: "Add shot" }).last().click();

    await expect(
      page.getByRole("heading", { name: "Interior on the monitor." }),
    ).toBeVisible();

    await page
      .getByLabel("Filter shots by shooting status")
      .selectOption("FINAL_OK");
    await expect(
      page.getByRole("heading", { name: "Interior on the monitor." }),
    ).toBeHidden();
  });
});
