// Smoke journey: the app opens, home shows the path, every route loads with no page errors and no sideways scroll.
import { test, expect } from "@playwright/test";

const routes = ["#/", "#/lesson/l1", "#/practice/hello", "#/record", "#/interpret", "#/speak", "#/facetoface",
  "#/dictionary", "#/sign/water", "#/you", "#/limits", "#/%E0%A4%A", "#/sign/%ZZ"];

test("every route opens cleanly", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  for (const r of routes) {
    await page.goto(r);
    await page.waitForTimeout(300);
    await expect(page.locator("h1").first(), `blank page on ${r}`).toBeAttached();
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(wide, `sideways scroll on ${r}`).toBeLessThanOrEqual(0);
  }
  expect(errors).toEqual([]);
});
