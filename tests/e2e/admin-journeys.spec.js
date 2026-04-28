const { test, expect } = require("@playwright/test");
const { collectConsoleErrors, signInFromHeader } = require("../helpers/session");

test("admin can publish a story and operate booking status from the console", async ({ page }) => {
  const errors = await collectConsoleErrors(page);

  await page.goto("/");
  await signInFromHeader(page, {
    email: "admin@travelglow.com",
    password: "Admin@123"
  });
  await expect(page.locator("#notificationBellBtn")).toBeVisible();
  await expect(page.locator('[data-nav-key="admin"]:visible')).toHaveCount(1);

  await page.goto("/blogs");
  await expect(page.locator("#notificationBellBtn")).toBeVisible();
  await expect(page.getByText("Publish a new destination story")).toBeVisible();
  await page.getByTestId("blog-title").fill("Playwright Admin Story");
  await page.locator("#blogExcerpt").fill("A short story added by the Playwright admin journey.");
  await page.locator("#blogContent").fill("This automated editorial entry confirms the admin composer is functional.");
  await page.locator("#blogImageUrl").fill("https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=80");
  await page.getByTestId("blog-submit-btn").click();
  await expect(page.getByText("Story published successfully.")).toBeVisible();
  await expect(page.getByText("Playwright Admin Story")).toBeVisible();

  await page.goto("/admin");
  await expect(page.locator("#notificationBellBtn")).toBeVisible();
  await expect(page.getByText("Platform overview")).toBeVisible();
  await expect(page.locator("#adminBookings").getByText("Sapa Mountain Escape").first()).toBeVisible();
  const select = page.locator("select[id^='booking-status-']").first();
  await select.selectOption("completed");
  await page.getByRole("button", { name: "Save status" }).first().click();
  await expect(page.getByText("Booking status updated successfully.")).toBeVisible();

  await page.getByRole("tab", { name: "Stories" }).click();
  const createdStory = page.locator(".blog-admin-item").filter({ hasText: "Playwright Admin Story" }).first();
  await expect(createdStory).toBeVisible();
  await createdStory.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete story" }).click();
  await expect(page.getByText("Story deleted.")).toBeVisible();

  expect(errors, `Console errors detected: ${errors.join("\n")}`).toEqual([]);
});
