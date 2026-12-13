import { expect, test } from "@playwright/test";
import {
  createProduction,
  createScene,
  createTestAccount,
  signUp,
} from "./support/app";

/**
 * Creates a shot with a single take through the shooting screen. The cut list
 * references both, so the shot and take have to exist first.
 */
async function createShotWithTake(
  page: import("@playwright/test").Page,
  productionId: string,
  sceneNumber: string,
  slugline: string,
  shotNumber: string,
  description: string,
  clipFilename: string,
): Promise<void> {
  await page.goto(`/productions/${productionId}/shots`);
  await page.getByRole("button", { name: "Add shot" }).click();
  await page
    .getByLabel("Scene")
    .selectOption({ label: `${sceneNumber} · ${slugline}` });
  await page.getByLabel("Shot number").fill(shotNumber);
  await page.getByLabel("Description").fill(description);
  await page.getByRole("button", { name: "Add shot" }).last().click();

  await expect(page.getByRole("heading", { name: description })).toBeVisible();

  await page.getByRole("button", { name: "Takes" }).click();
  await page.getByRole("button", { name: "Add take" }).click();
  await page.getByLabel("Clip filename").fill(clipFilename);
  await page.getByRole("button", { name: "Add take" }).last().click();
  await expect(page.getByText(clipFilename)).toBeVisible();
}

test.describe("Phase 4 — editorial cut list", () => {
  test.beforeEach(async ({ page }) => {
    // The cut list confirms deletions.
    page.on("dialog", (dialog) => {
      void dialog.accept();
    });
  });

  test("adds a cut list entry and updates its editorial status", async ({
    page,
  }) => {
    const account = createTestAccount("phase4");
    await signUp(page, account);

    const productionId = await createProduction(
      page,
      `E2E Cut List ${Date.now()}`,
    );
    await createScene(page, productionId, "01", "EXT. GHAT - DAWN");
    await createShotWithTake(
      page,
      productionId,
      "01",
      "EXT. GHAT - DAWN",
      "01A",
      "Wide of the ghat at first light.",
      "ghat_dawn_t01.mp4",
    );

    await page.goto(`/productions/${productionId}/edit`);
    await expect(
      page.getByRole("heading", { name: "Cut list", exact: true }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Add entry" }).click();
    await page.getByLabel("Shot", { exact: true }).selectOption({
      label: "01A · Wide of the ghat at first light.",
    });
    await page.getByLabel("Take", { exact: true }).selectOption({
      label: "Take 1 · ghat_dawn_t01.mp4",
    });
    await page.getByLabel("Editorial status").selectOption("SELECTED");
    await page.getByLabel("Sort order").fill("3");
    await page.getByLabel("Reel").fill("AX");
    await page.getByLabel("Transition").fill("C");
    await page.getByLabel("Source in").fill("00:00:10:00");
    await page.getByLabel("Source out").fill("00:00:22:00");
    await page.getByLabel("Notes").fill("Hold on the reaction.");
    await page.getByRole("button", { name: "Add entry" }).last().click();

    const entry = page.getByRole("article").filter({ hasText: "Shot 01A" });
    await expect(entry).toBeVisible();
    await expect(entry.getByText("Selected")).toBeVisible();
    await expect(entry.getByText("ghat_dawn_t01.mp4")).toBeVisible();
    await expect(entry.getByText("Reel AX")).toBeVisible();
    await expect(entry.getByText("Hold on the reaction.")).toBeVisible();

    // Move the entry to another editorial status.
    await entry.getByRole("button", { name: "Edit" }).click();
    await page.getByLabel("Editorial status").selectOption("REJECTED");
    await page.getByRole("button", { name: "Save changes" }).click();

    await expect(entry.getByText("Rejected")).toBeVisible();
    await expect(entry.getByText("Selected")).toBeHidden();
  });

  test("filters the cut list by editorial status and deletes an entry", async ({
    page,
  }) => {
    const account = createTestAccount("phase4-filter");
    await signUp(page, account);

    const productionId = await createProduction(
      page,
      `E2E Cut List Filter ${Date.now()}`,
    );
    await createScene(page, productionId, "02", "INT. STUDIO - NIGHT");
    await createShotWithTake(
      page,
      productionId,
      "02",
      "INT. STUDIO - NIGHT",
      "02A",
      "Interior on the monitor.",
      "studio_t01.mp4",
    );

    await page.goto(`/productions/${productionId}/edit`);
    await page.getByRole("button", { name: "Add entry" }).click();
    await page.getByLabel("Shot", { exact: true }).selectOption({
      label: "02A · Interior on the monitor.",
    });
    await page.getByRole("button", { name: "Add entry" }).last().click();

    const entry = page.getByRole("article").filter({ hasText: "Shot 02A" });
    await expect(entry).toBeVisible();
    await expect(entry.getByText("Pending")).toBeVisible();

    // Filtering by another status hides the entry.
    await page
      .getByLabel("Filter cut list entries by status")
      .selectOption("SELECTED");
    await expect(entry).toBeHidden();

    await page
      .getByLabel("Filter cut list entries by status")
      .selectOption("PENDING");
    await expect(entry).toBeVisible();

    await entry.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("No cut list entries")).toBeVisible();
  });
});
