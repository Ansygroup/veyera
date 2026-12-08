import { test, expect } from "@playwright/test";

test("rtl switch", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll("button"));
    const b = btns.find((x) => x.textContent?.trim() === "ع");
    (b as HTMLElement)?.click();
  });
  await page.waitForTimeout(300);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});
