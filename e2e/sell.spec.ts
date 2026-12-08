import { test, expect } from "@playwright/test";

test("sell page has photo input", async ({ page }) => {
  await page.goto("/sell");
  await expect(page.locator("input[type=file]")).toBeVisible();
});
