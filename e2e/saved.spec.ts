import { test, expect } from "@playwright/test";

test("saved persists", async ({ page }) => {
  await page.goto("/buy");
  // save first car if button exists
  const saveBtn = page.getByRole("button", { name: /save/i }).first();
  if (await saveBtn.isVisible()) await saveBtn.click();
  await page.goto("/saved");
  await expect(page).toHaveURL(/saved/);
  // local storage check
  const raw = await page.evaluate(() => localStorage.getItem("veyra.demo.v1"));
  expect(raw).toBeTruthy();
});
