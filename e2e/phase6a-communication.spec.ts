import { expect, test, type Page } from "@playwright/test";
import { createProduction, createTestAccount, signUp } from "./support/app";

/**
 * Opens the communication module and waits for the channel list to settle.
 */
async function openChannels(page: Page, productionId: string): Promise<void> {
  await page.goto(`/productions/${productionId}/channels`);
  await expect(
    page.getByRole("heading", { name: "Channels", exact: true, level: 1 }),
  ).toBeVisible();
}

/**
 * Creates a channel through the UI and waits for it to become the active
 * channel.
 */
async function createChannel(
  page: Page,
  name: string,
  description: string,
  type: "GENERAL" | "ANNOUNCEMENTS" = "GENERAL",
): Promise<void> {
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Description").fill(description);
  await page.getByLabel("Type").selectOption(type);
  await page.getByRole("button", { name: "Create channel" }).click();
  await expect(
    page.getByRole("heading", { name, exact: true, level: 2 }),
  ).toBeVisible();
}

/** The messages of the active channel. */
function messageList(page: Page) {
  return page.getByRole("list", { name: "Channel messages" });
}

/** The replies of the open thread. */
function replyList(page: Page) {
  return page.getByRole("list", { name: "Thread replies" });
}

/** The composer of the active channel. */
function composer(page: Page) {
  return page.getByRole("textbox", { name: "Message" });
}

test.describe("Phase 6A — channels, messages, and threads", () => {
  test("creates a channel, posts a message, and keeps it after a reload", async ({
    page,
  }) => {
    const account = createTestAccount("phase6a-channels");
    await signUp(page, account);

    const productionId = await createProduction(
      page,
      `E2E Channels ${Date.now()}`,
    );
    await openChannels(page, productionId);

    await createChannel(page, "Production talk", "Day-to-day coordination.");

    // The first message is posted to the active channel.
    await composer(page).fill("Call sheet is out.");
    await page.getByRole("button", { name: "Post", exact: true }).click();
    await expect(
      messageList(page).getByText("Call sheet is out."),
    ).toBeVisible();

    // The composer is cleared once the message is stored.
    await expect(composer(page)).toHaveValue("");

    // The conversation is stored on the server, so it survives a reload.
    await page.reload();
    await expect(
      messageList(page).getByText("Call sheet is out."),
    ).toBeVisible();
  });

  test("replies in a thread and keeps the reply count", async ({ page }) => {
    const account = createTestAccount("phase6a-threads");
    await signUp(page, account);

    const productionId = await createProduction(
      page,
      `E2E Threads ${Date.now()}`,
    );
    await openChannels(page, productionId);

    await createChannel(page, "Production talk", "Day-to-day coordination.");

    await composer(page).fill("Call sheet is out.");
    await page.getByRole("button", { name: "Post", exact: true }).click();
    await expect(
      messageList(page).getByText("Call sheet is out."),
    ).toBeVisible();

    // The thread of the root message is opened and the reply is posted.
    await page.getByRole("button", { name: "Thread (0)" }).click();
    await expect(
      page.getByRole("heading", { name: "Thread", exact: true }),
    ).toBeVisible();
    await page.getByRole("textbox", { name: "Reply" }).fill("Location 4.");
    await page.getByRole("button", { name: "Reply", exact: true }).click();
    await expect(replyList(page).getByText("Location 4.")).toBeVisible();

    // The root message counts the reply of its thread once the thread closes.
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Thread (1)" }),
    ).toBeVisible();
  });

  test("removes a channel and returns the list to its empty state", async ({
    page,
  }) => {
    const account = createTestAccount("phase6a-delete");
    await signUp(page, account);

    const productionId = await createProduction(
      page,
      `E2E Channel cleanup ${Date.now()}`,
    );
    await openChannels(page, productionId);

    await createChannel(page, "Scratch channel", "A channel to remove.");

    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(
      page.getByText("No channels yet. A producer can create the first one."),
    ).toBeVisible();
  });
});
