import { expect, test, type Page } from "@playwright/test";
import { createProduction, createTestAccount, signUp } from "./support/app";

/**
 * Opens the moodboard module and waits for the board list to settle.
 */
async function openMoodboards(page: Page, productionId: string): Promise<void> {
  await page.goto(`/productions/${productionId}/moodboards`);
  await expect(
    page.getByRole("heading", { name: "Moodboards", exact: true }),
  ).toBeVisible();
}

/**
 * Creates a board through the UI and waits for the canvas to open.
 */
async function createBoard(
  page: Page,
  title: string,
  description: string,
): Promise<void> {
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Description").fill(description);
  await page.getByRole("button", { name: "Create board" }).click();
  await expect(
    page.getByRole("heading", { name: title, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("application", { name: "Moodboard canvas" }),
  ).toBeVisible();
}

/**
 * Drags a card on the canvas by the given screen offset. The card snaps to
 * the shared eight-unit grid, so the offset is a multiple of eight.
 */
async function dragCard(
  page: Page,
  card: import("@playwright/test").Locator,
  offsetX: number,
  offsetY: number,
): Promise<void> {
  const box = await card.boundingBox();
  expect(box).not.toBeNull();
  if (!box) {
    return;
  }
  const startX = box.x + box.width / 2;
  const startY = box.y + box.height / 2;

  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + offsetX, startY + offsetY, { steps: 8 });
  await page.mouse.up();
}

test.describe("Phase 5B — moodboard canvas", () => {
  test("creates a board, adds a card, and persists the dragged layout", async ({
    page,
  }) => {
    const account = createTestAccount("phase5b-moodboard");
    await signUp(page, account);

    const productionId = await createProduction(
      page,
      `E2E Moodboard ${Date.now()}`,
    );
    await openMoodboards(page, productionId);

    await createBoard(page, "Night palette", "The blue hour.");

    // A text card is added to the board and lands on the canvas.
    await page.getByRole("button", { name: "Add card" }).click();
    await page.getByLabel("Text").fill("Dawn over the ghat");
    await page.getByRole("button", { name: "Create card" }).click();

    const card = page.getByRole("button", { name: "text card" });
    await expect(card).toBeVisible();
    await expect(card).toContainText("Dawn over the ghat");

    // The card is selected, and the inspector shows the saved layout.
    await card.click();
    await expect(
      page.getByRole("heading", { name: "Text card", exact: true }),
    ).toBeVisible();
    await expect(page.getByText("0, 0", { exact: true })).toBeVisible();

    // The card is dragged across the canvas and the position is committed.
    await dragCard(page, card, 120, 80);
    await expect(page.getByText("120, 80", { exact: true })).toBeVisible();

    // The layout is stored on the server, so it survives a reload.
    await page.reload();
    const reloadedCard = page.getByRole("button", { name: "text card" });
    await expect(reloadedCard).toBeVisible();
    await reloadedCard.click();
    await expect(page.getByText("120, 80", { exact: true })).toBeVisible();
  });

  test("edits a colour swatch card and removes the card and the board", async ({
    page,
  }) => {
    const account = createTestAccount("phase5b-colour");
    await signUp(page, account);

    const productionId = await createProduction(
      page,
      `E2E Colour ${Date.now()}`,
    );
    await openMoodboards(page, productionId);

    await createBoard(page, "Colour study", "The four-colour palette.");

    await page.getByRole("button", { name: "Add card" }).click();
    await page.getByLabel("Card type").selectOption("COLOUR_SWATCH");
    await page.getByLabel("Colour").fill("#7F7F7F");
    await page.getByRole("button", { name: "Create card" }).click();

    const card = page.getByRole("button", { name: "colour swatch card" });
    await expect(card).toBeVisible();
    await expect(card.locator("div")).toHaveCSS(
      "background-color",
      "rgb(127, 127, 127)",
    );

    // The swatch is recoloured from the inspector and the change is saved.
    await card.click();
    await expect(
      page.getByRole("heading", { name: "Colour swatch card", exact: true }),
    ).toBeVisible();
    await page.getByRole("textbox", { name: "Colour" }).fill("#111111");
    await page.getByRole("button", { name: "Save card" }).click();
    await expect(card.locator("div")).toHaveCSS(
      "background-color",
      "rgb(17, 17, 17)",
    );

    // The card is removed from the board.
    await page.getByRole("button", { name: "Delete card" }).click();
    await expect(
      page.getByRole("button", { name: "colour swatch card" }),
    ).toHaveCount(0);

    // The board itself is removed, and the list returns to its empty state.
    await page.getByRole("button", { name: "Delete board" }).click();
    await expect(page.getByText("No moodboards")).toBeVisible();
  });
});
