const { test, expect } = require("@playwright/test");
const { loginViaApi } = require("../helpers/session");

test("health endpoint is available", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.ok()).toBeTruthy();
  const payload = await response.json();
  expect(payload).toMatchObject({ status: "ok" });
});

test("protected endpoints enforce auth and roles", async ({ request }) => {
  const unauthenticated = await request.get("/api/bookings");
  expect(unauthenticated.status()).toBe(401);

  const userToken = await loginViaApi(request, {
    email: "guest@travelglow.com",
    password: "Guest@123"
  });

  const forbidden = await request.get("/api/admin/stats", {
    headers: {
      Authorization: `Bearer ${userToken}`
    }
  });
  expect(forbidden.status()).toBe(403);
});

test("tour filters and booking validation reject invalid input", async ({ request }) => {
  const invalidTourFilter = await request.get("/api/tours?minPrice=abc");
  expect(invalidTourFilter.status()).toBe(400);

  const userToken = await loginViaApi(request, {
    email: "guest@travelglow.com",
    password: "Guest@123"
  });

  const invalidBooking = await request.post("/api/bookings", {
    headers: {
      Authorization: `Bearer ${userToken}`
    },
    data: {
      tourId: "invalid-tour-id",
      travelDate: "2020-01-01",
      guests: 0
    }
  });
  expect(invalidBooking.status()).toBe(400);
});

test("admin booking status rejects invalid values", async ({ request }) => {
  const adminToken = await loginViaApi(request, {
    email: "admin@travelglow.com",
    password: "Admin@123"
  });

  const bookings = await request.get("/api/bookings", {
    headers: {
      Authorization: `Bearer ${adminToken}`
    }
  });
  const payload = await bookings.json();
  const bookingId = payload.bookings[0]._id;

  const invalidStatus = await request.patch(`/api/bookings/${bookingId}/status`, {
    headers: {
      Authorization: `Bearer ${adminToken}`
    },
    data: {
      status: "unknown"
    }
  });
  expect(invalidStatus.status()).toBe(400);
});

test("booking enforces maxGroupSize and allowed startDates", async ({ request }) => {
  const userToken = await loginViaApi(request, {
    email: "guest@travelglow.com",
    password: "Guest@123"
  });

  const toursResponse = await request.get("/api/tours");
  expect(toursResponse.ok()).toBeTruthy();
  const { tours } = await toursResponse.json();
  const tour = tours.find(
    (candidate) =>
      Number.isInteger(candidate.maxGroupSize) &&
      candidate.maxGroupSize > 0 &&
      Array.isArray(candidate.startDates) &&
      candidate.startDates.length > 0
  );
  expect(tour).toBeTruthy();

  const validDate = tour.startDates[0];
  const overGroupSize = await request.post("/api/bookings", {
    headers: {
      Authorization: `Bearer ${userToken}`
    },
    data: {
      tourId: tour._id,
      travelDate: validDate,
      guests: tour.maxGroupSize + 1
    }
  });
  expect(overGroupSize.status()).toBe(400);
  await expect(overGroupSize.json()).resolves.toMatchObject({
    message: `Guests cannot exceed max group size (${tour.maxGroupSize}).`
  });

  const invalidStartDate = await request.post("/api/bookings", {
    headers: {
      Authorization: `Bearer ${userToken}`
    },
    data: {
      tourId: tour._id,
      travelDate: "2026-12-31",
      guests: Math.max(1, tour.maxGroupSize - 1)
    }
  });
  expect(invalidStartDate.status()).toBe(400);
  await expect(invalidStartDate.json()).resolves.toMatchObject({
    message: "travelDate must match one of the tour startDates."
  });
});

test("chat support readOnly does not create a new conversation", async ({ request }) => {
  const uniqueEmail = `readonly-${Date.now()}@travelglow.com`;
  const registerResponse = await request.post("/api/auth/register", {
    data: {
      name: "ReadOnly Guest",
      email: uniqueEmail,
      password: "Guest@123"
    }
  });
  expect(registerResponse.status()).toBe(201);
  const registerPayload = await registerResponse.json();
  const userToken = registerPayload.token;

  const readOnlyBefore = await request.get("/api/chat/support?readOnly=true", {
    headers: {
      Authorization: `Bearer ${userToken}`
    }
  });
  expect(readOnlyBefore.ok()).toBeTruthy();
  await expect(readOnlyBefore.json()).resolves.toMatchObject({
    conversation: null,
    messages: []
  });

  const createConversation = await request.get("/api/chat/support", {
    headers: {
      Authorization: `Bearer ${userToken}`
    }
  });
  expect(createConversation.ok()).toBeTruthy();
  const createPayload = await createConversation.json();
  expect(createPayload.conversation).toBeTruthy();
  const createdConversationId = createPayload.conversation._id;

  const readOnlyAfter = await request.get("/api/chat/support?readOnly=1", {
    headers: {
      Authorization: `Bearer ${userToken}`
    }
  });
  expect(readOnlyAfter.ok()).toBeTruthy();
  const readOnlyAfterPayload = await readOnlyAfter.json();
  expect(readOnlyAfterPayload.conversation?._id).toBe(createdConversationId);
});

test("notifications endpoints return expected basic contract", async ({ request }) => {
  const userToken = await loginViaApi(request, {
    email: "guest@travelglow.com",
    password: "Guest@123"
  });

  const listResponse = await request.get("/api/notifications?limit=2&page=1", {
    headers: {
      Authorization: `Bearer ${userToken}`
    }
  });
  expect(listResponse.ok()).toBeTruthy();
  const listPayload = await listResponse.json();
  expect(Array.isArray(listPayload.notifications)).toBeTruthy();
  expect(listPayload.notifications.length).toBeLessThanOrEqual(2);
  expect(listPayload.pagination).toMatchObject({
    page: 1,
    limit: 2
  });
  expect(typeof listPayload.pagination.total).toBe("number");
  expect(typeof listPayload.pagination.totalPages).toBe("number");

  const unreadCountResponse = await request.get("/api/notifications/unread-count", {
    headers: {
      Authorization: `Bearer ${userToken}`
    }
  });
  expect(unreadCountResponse.ok()).toBeTruthy();
  const unreadCountPayload = await unreadCountResponse.json();
  expect(typeof unreadCountPayload.unreadCount).toBe("number");

  const markAllResponse = await request.patch("/api/notifications/read-all", {
    headers: {
      Authorization: `Bearer ${userToken}`
    }
  });
  expect(markAllResponse.ok()).toBeTruthy();
  const markAllPayload = await markAllResponse.json();
  expect(typeof markAllPayload.updatedCount).toBe("number");

  const invalidCategoryResponse = await request.get("/api/notifications?category=invalid", {
    headers: {
      Authorization: `Bearer ${userToken}`
    }
  });
  expect(invalidCategoryResponse.status()).toBe(400);
});
