import { test, expect } from "@playwright/test";

test("finance calculator", async ({ page }) => {
  await page.goto("/finance/calculator");
  await expect(page.getByText(/monthly payment/i)).toBeVisible();
});
