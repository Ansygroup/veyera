import { test, expect } from "@playwright/test";

test("inventory shows cars", async ({ page }) => {
  await page.goto("/buy");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("article.card, .car-card, a[href^='/car/']").first()).toBeVisible();
});
