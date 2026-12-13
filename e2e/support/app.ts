import { expect, type Page } from "@playwright/test";

export interface TestAccount {
  email: string;
  password: string;
  displayName: string;
}

export function createTestAccount(prefix: string): TestAccount {
  const unique = `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10_000)}`;
  return {
    email: `${unique}@e2e.sampada.test`,
    password: "SampadaE2E123!",
    displayName: `E2E ${prefix}`,
  };
}

/**
 * Signs a brand new account up through the real sign-up form and waits for the
 * productions workspace to load. The local Supabase stack runs with email
 * confirmations disabled, so the session is created immediately.
 */
export async function signUp(page: Page, account: TestAccount): Promise<void> {
  await page.goto("/signup");
  await page.getByLabel("Display name").fill(account.displayName);
  await page.getByLabel("Email address").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/productions/);
  await expect(
    page.getByRole("heading", { name: /Productions/i }),
  ).toBeVisible();
}

/**
 * Creates a production through the UI and returns its id, parsed from the
 * workspace URL. The list view stays on `/productions` after creation, so the
 * helper opens the new workspace from the list.
 */
export async function createProduction(
  page: Page,
  name: string,
  logline = "End-to-end verification production",
): Promise<string> {
  await page.goto("/productions");
  const createButton = page
    .getByRole("button", { name: "Create production" })
    .first();
  await createButton.click();

  await page.getByLabel("Production name").fill(name);
  await page.getByLabel("Logline").fill(logline);
  await page.getByRole("button", { name: "Create production" }).last().click();

  const productionLink = page.getByRole("link", { name: new RegExp(name) });
  await expect(productionLink).toBeVisible();
  await productionLink.click();

  await page.waitForURL(/\/productions\/[0-9a-f-]{36}/);
  const productionId = new URL(page.url()).pathname.split("/").pop();
  expect(productionId).toMatch(/^[0-9a-f-]{36}$/);
  return productionId ?? "";
}

/** Creates a planning scene, which shots reference. */
export async function createScene(
  page: Page,
  productionId: string,
  sceneNumber: string,
  slugline: string,
): Promise<void> {
  await page.goto(`/productions/${productionId}/scenes`);
  await page.getByRole("button", { name: "Add scene" }).click();
  await page.getByLabel("Scene number").fill(sceneNumber);
  await page.getByLabel("Slugline").fill(slugline);
  await page.getByRole("button", { name: "Add scene" }).last().click();
  await expect(page.getByRole("heading", { name: slugline })).toBeVisible();
}
