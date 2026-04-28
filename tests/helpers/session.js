const { expect } = require("@playwright/test");

async function signInFromHeader(page, { email, password }) {
  await page.getByTestId("login-open-btn").click();
  await page.getByTestId("auth-email").fill(email);
  await page.getByTestId("auth-password").fill(password);
  await page.getByTestId("auth-submit-btn").click();
  await expect(page.getByTestId("logout-btn")).toBeVisible();
}

async function collectConsoleErrors(page) {
  const errors = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    errors.push(error.message);
  });
  return errors;
}

async function loginViaApi(request, { email, password }) {
  const response = await request.post("/api/auth/login", {
    data: { email, password }
  });
  expect(response.ok()).toBeTruthy();
  const payload = await response.json();
  return payload.token;
}

module.exports = {
  collectConsoleErrors,
  loginViaApi,
  signInFromHeader
};
