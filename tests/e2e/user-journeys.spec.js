const { test, expect } = require("@playwright/test");
const { collectConsoleErrors, signInFromHeader } = require("../helpers/session");

test("guest user can sign in, book a tour, manage dashboard, and publish a community post", async ({ page }) => {
  const errors = await collectConsoleErrors(page);

  await page.goto("/dashboard");
  await expect(page.getByText("Sign in to access your Travel Glow dashboard.")).toBeVisible();

  await page.goto("/");
  await signInFromHeader(page, {
    email: "guest@travelglow.com",
    password: "Guest@123"
  });
  await expect(page.locator("#notificationBellBtn")).toBeVisible();
  await expect(page.locator('[data-nav-key="admin"]:visible')).toHaveCount(0);

  await page.goto("/tours");
  await expect(page.locator("#notificationBellBtn")).toBeVisible();
  await page.getByTestId("tour-keyword").fill("Sapa");
  await page.getByTestId("tour-filter-submit").click();
  await expect(page.getByText("Sapa Mountain Escape")).toBeVisible();
  await page.getByTestId("book-tour-btn").first().click();
  await page.getByTestId("booking-date").fill("2026-06-02");
  await page.getByTestId("booking-guests").fill("2");
  await page.getByTestId("booking-submit-btn").click();
  await expect(page.getByText("Booking confirmed for")).toBeVisible();

  await page.goto("/dashboard");
  await expect(page.locator("#notificationBellBtn")).toBeVisible();
  await expect(page.locator("#myBookings").getByText("Sapa Mountain Escape").first()).toBeVisible();

  await page.goto("/community");
  await expect(page.locator("#notificationBellBtn")).toBeVisible();
  const createdPost = "Playwright created this travel note to verify the community workflow.";
  await page.getByTestId("post-content").fill(createdPost);
  await page.getByTestId("post-submit-btn").click();
  await expect(page.getByText("Your post is live in the community feed.")).toBeVisible();
  const createdCard = page.locator(".post-card").filter({ hasText: createdPost }).first();
  await expect(createdCard).toBeVisible();
  await createdCard.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete post" }).click();
  await expect(page.getByText("Post deleted successfully.")).toBeVisible();

  await page.goto("/settings");
  await expect(page.locator("h1")).toContainText("Personalize your experience");
  await expect(page.locator("#notificationBellBtn")).toBeVisible();
  await page.locator("#settingNotifyEmail").click();
  await page.locator("#saveSettingsBtn").click();
  await expect(page.locator("#settingsFormMessage")).toContainText("Settings saved");

  expect(errors, `Console errors detected: ${errors.join("\n")}`).toEqual([]);
});
