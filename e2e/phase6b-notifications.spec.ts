import { expect, test, type Page } from "@playwright/test";
import { createProduction, createTestAccount, signUp } from "./support/app";

/**
 * Opens the notification centre of the production and waits for the inbox to
 * settle.
 */
async function openNotifications(
  page: Page,
  productionId: string,
): Promise<void> {
  await page.goto(`/productions/${productionId}/notifications`);
  await expect(
    page.getByRole("heading", { name: "Notifications", exact: true, level: 1 }),
  ).toBeVisible();
}

/** The inbox of the notification centre. */
function inbox(page: Page) {
  return page.getByRole("list", { name: "Notifications" });
}

/** The list of the broadcast unit alerts. */
function unitAlerts(page: Page) {
  return page.getByRole("list", { name: "Unit alerts" });
}

/**
 * Waits for a request to the notification API. The browser aborts an
 * in-flight request when the page reloads, so a test that reloads after a
 * mutation waits for the response first.
 */
function waitForNotificationApi(
  page: Page,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
): Promise<void> {
  return page
    .waitForResponse(
      (response) =>
        response.url().includes(path) && response.request().method() === method,
    )
    .then(() => undefined);
}

test.describe("Phase 6B — notifications, unit alerts, and preferences", () => {
  test("opens the notification centre of the production", async ({ page }) => {
    const account = createTestAccount("phase6b-notifications");
    await signUp(page, account);

    const productionId = await createProduction(
      page,
      `E2E Notifications ${Date.now()}`,
    );
    await openNotifications(page, productionId);

    // A brand new production has no notification yet.
    await expect(page.getByText("Nothing to read")).toBeVisible();

    // The preference panel shows the effective defaults.
    await expect(page.getByLabel("Messages", { exact: true })).toBeChecked();
    await expect(
      page.getByLabel("Push notifications", { exact: true }),
    ).toBeChecked();
  });

  test("sends a unit alert and lists it", async ({ page }) => {
    const account = createTestAccount("phase6b-alerts");
    await signUp(page, account);

    const productionId = await createProduction(
      page,
      `E2E Unit alerts ${Date.now()}`,
    );
    await openNotifications(page, productionId);

    await page.getByRole("button", { name: "Send alert" }).click();
    await page.getByLabel("Title", { exact: true }).fill("Weather hold");
    await page
      .getByLabel("Message", { exact: true })
      .fill("Shooting is delayed by two hours.");
    await page.getByLabel("Severity", { exact: true }).selectOption("CRITICAL");
    await page.getByRole("button", { name: "Send alert" }).last().click();

    await expect(unitAlerts(page).getByText("Weather hold")).toBeVisible();
    await expect(
      unitAlerts(page).getByText("Shooting is delayed by two hours."),
    ).toBeVisible();

    // The alert is stored on the server, so it survives a reload.
    await page.reload();
    await expect(unitAlerts(page).getByText("Weather hold")).toBeVisible();
  });

  test("keeps the saved notification preferences after a reload", async ({
    page,
  }) => {
    const account = createTestAccount("phase6b-preferences");
    await signUp(page, account);

    const productionId = await createProduction(
      page,
      `E2E Preferences ${Date.now()}`,
    );
    await openNotifications(page, productionId);

    await page.getByLabel("Messages", { exact: true }).uncheck();
    await page.getByLabel("Push notifications", { exact: true }).uncheck();

    const saved = waitForNotificationApi(
      page,
      "PATCH",
      "notification-preferences",
    );
    await page.getByRole("button", { name: "Save preferences" }).click();
    await saved;

    await page.reload();
    await expect(
      page.getByLabel("Messages", { exact: true }),
    ).not.toBeChecked();
    await expect(
      page.getByLabel("Push notifications", { exact: true }),
    ).not.toBeChecked();
    await expect(page.getByLabel("Unit alerts", { exact: true })).toBeChecked();
  });

  test("registers a push device and removes it again", async ({ page }) => {
    const account = createTestAccount("phase6b-devices");
    await signUp(page, account);

    const productionId = await createProduction(
      page,
      `E2E Devices ${Date.now()}`,
    );
    await openNotifications(page, productionId);

    await page
      .getByLabel("Push token", { exact: true })
      .fill("ExponentPushToken[e2e-device-0001]");
    await page.getByLabel("Platform", { exact: true }).selectOption("ANDROID");
    await page.getByLabel("Device name", { exact: true }).fill("E2E device");

    const registered = waitForNotificationApi(page, "POST", "push-tokens");
    await page.getByRole("button", { name: "Register device" }).click();
    await registered;

    const devices = page.getByRole("list", { name: "Push tokens" });
    await expect(devices.getByText("E2E device")).toBeVisible();

    // The stored token is a credential, so only a masked suffix is shown.
    await expect(devices.getByText(/••••-0001\]/)).toBeVisible();
    await expect(
      devices.getByText("ExponentPushToken[e2e-device-0001]"),
    ).toHaveCount(0);

    const removed = waitForNotificationApi(page, "DELETE", "push-tokens");
    await devices.getByRole("button", { name: "Remove" }).click();
    await removed;

    await expect(
      page.getByText("No device is registered for push notifications."),
    ).toBeVisible();
  });
});
