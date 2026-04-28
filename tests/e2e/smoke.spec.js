const { test, expect } = require("@playwright/test");
const { collectConsoleErrors } = require("../helpers/session");

const viewports = [
  { width: 375, height: 812 },
  { width: 768, height: 1024 },
  { width: 1024, height: 900 },
  { width: 1440, height: 980 }
];

const routes = [
  { path: "/", heading: "Plan a premium escape, then manage every step in one calm place." },
  { path: "/tours", heading: "Book a trip with enough detail to decide fast." },
  { path: "/community", heading: "See what travellers are saying before and after they book." },
  { path: "/blogs", heading: "Long-form travel stories that support real trip planning." },
  { path: "/dashboard", heading: "Keep your profile, bookings, and posts in one clear workspace." },
  { path: "/admin", heading: "Run bookings, moderation, and editorial tools from one stable control center." }
];

for (const viewport of viewports) {
  test(`public routes render correctly at ${viewport.width}px`, async ({ page }) => {
    const errors = await collectConsoleErrors(page);
    await page.setViewportSize(viewport);

    for (const route of routes) {
      await page.goto(route.path);
      await expect(page.locator("h1")).toContainText(route.heading);
      await expect(page.locator("#siteHeader")).toBeVisible();
    }

    expect(errors, `Console errors detected: ${errors.join("\n")}`).toEqual([]);
  });
}
