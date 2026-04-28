import {
  apiFetch,
  confirmAction,
  ensureAdmin,
  ensureLoggedIn,
  escapeHtml,
  fileToDataUrl,
  formatCurrency,
  formatDate,
  formatDateTime,
  getAuthState,
  getQueryParams,
  initPage,
  onAuthChange,
  readEntityId,
  renderEmptyState,
  renderSkeleton,
  setButtonBusy,
  setFormMessage,
  setSessionUser,
  showToast
} from "/js/common.js";
import { t } from "/js/i18n.js";

const ADMIN_CHAT_POLL_INTERVAL_MS = 5000;
const DASHBOARD_QUERY = getQueryParams();

let uploadedAvatarData = "";
const adminMessenger = {
  activeConversationId: "",
  requestedConversationId: readEntityId(DASHBOARD_QUERY.get("conversationId")),
  requestedOpen: ["1", "true", "yes"].includes(String(DASHBOARD_QUERY.get("adminMessenger") || "").toLowerCase()),
  threads: [],
  pollTimer: null,
  opened: false
};

document.addEventListener("DOMContentLoaded", async () => {
  await initPage("dashboard");
  bindEvents();
  await refreshDashboard();

  onAuthChange(async () => {
    await refreshDashboard();
  });
});

function bindEvents() {
  document.getElementById("profileAvatarFile")?.addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      uploadedAvatarData = "";
      return;
    }

    try {
      uploadedAvatarData = await fileToDataUrl(file);
      renderProfilePreview({
        ...(getAuthState().user || {}),
        avatar: uploadedAvatarData
      });
      showToast("Avatar uploaded into your profile form.", "success");
    } catch (error) {
      uploadedAvatarData = "";
      showToast(error.message, "error");
    }
  });

  document.getElementById("profileForm")?.addEventListener("submit", submitProfile);
  document.getElementById("refreshBookingsBtn")?.addEventListener("click", loadMyBookings);
  document.getElementById("refreshMyPostsBtn")?.addEventListener("click", loadMyPosts);

  document.getElementById("myBookings")?.addEventListener("click", async (event) => {
    const cancelBtn = event.target.closest(".cancel-booking-btn");
    if (!cancelBtn) {
      return;
    }
    await cancelBooking(cancelBtn.getAttribute("data-booking-id"));
  });

  document.getElementById("myPosts")?.addEventListener("click", async (event) => {
    const deleteBtn = event.target.closest(".delete-post-btn");
    if (!deleteBtn) {
      return;
    }
    await deleteMyPost(deleteBtn.getAttribute("data-post-id"));
  });

  document.getElementById("toggleAdminMessengerBtn")?.addEventListener("click", async () => {
    const next = !adminMessenger.opened;
    setAdminMessengerOpen(next);
    if (next) {
      await loadAdminMessenger({ forceMessages: true });
    }
  });

  document.getElementById("refreshAdminMessengerBtn")?.addEventListener("click", async () => {
    await loadAdminMessenger({ forceMessages: true, forceThreads: true });
  });

  document.getElementById("adminDashboardThreads")?.addEventListener("click", async (event) => {
    const button = event.target.closest(".chat-thread-btn");
    if (!button) {
      return;
    }
    await selectAdminThread(button.getAttribute("data-conversation-id"));
  });

  document.getElementById("adminDashboardChatForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    await sendAdminDashboardMessage();
  });

  document.getElementById("adminDashboardChatInput")?.addEventListener("keydown", async (event) => {
    if (event.key !== "Enter" || event.shiftKey) {
      return;
    }
    event.preventDefault();
    await sendAdminDashboardMessage();
  });
}

async function refreshDashboard() {
  const gate = document.getElementById("dashboardGate");
  const content = document.getElementById("dashboardContent");
  const auth = getAuthState();
  const adminSection = document.getElementById("adminMessengerSection");

  if (!auth.user) {
    gate.classList.remove("hidden");
    content.classList.add("hidden");
    adminSection?.classList.add("hidden");
    stopAdminMessengerPolling();
    setAdminMessengerOpen(false);
    return;
  }

  gate.classList.add("hidden");
  content.classList.remove("hidden");

  renderSkeleton(document.getElementById("dashboardMetrics"), "stats", 3);
  renderSkeleton(document.getElementById("myBookings"), "list", 3);
  renderSkeleton(document.getElementById("myPosts"), "list", 2);

  await Promise.all([loadProfile(), loadMyBookings(), loadMyPosts()]);

  if (auth.user.role === "admin") {
    adminSection?.classList.remove("hidden");
    if (adminMessenger.requestedOpen) {
      setAdminMessengerOpen(true);
      adminMessenger.requestedOpen = false;
    }
    const toggle = document.getElementById("toggleAdminMessengerBtn");
    if (toggle) {
      toggle.textContent = adminMessenger.opened ? t("chat.admin.hide") : t("chat.admin.toggle");
    }
    if (adminMessenger.opened) {
      await loadAdminMessenger({ forceMessages: true });
      startAdminMessengerPolling();
    }
  } else {
    adminSection?.classList.add("hidden");
    setAdminMessengerOpen(false);
    stopAdminMessengerPolling();
  }
}

async function loadProfile() {
  try {
    const data = await apiFetch("/users/me", { auth: true });
    const user = data.user;
    document.getElementById("profileName").value = user.name || "";
    document.getElementById("profileBio").value = user.bio || "";
    document.getElementById("profileAvatarUrl").value = user.avatar || "";
    renderProfileSummary(user);
    renderProfilePreview(user);
    setSessionUser(user);
  } catch (error) {
    showToast(error.message, "error");
  }
}

async function submitProfile(event) {
  event.preventDefault();
  const submitButton = document.getElementById("profileSubmitBtn");
  if (!ensureLoggedIn()) {
    return;
  }

  const payload = {
    name: document.getElementById("profileName")?.value.trim() || "",
    bio: document.getElementById("profileBio")?.value.trim() || "",
    avatar: uploadedAvatarData || document.getElementById("profileAvatarUrl")?.value.trim() || ""
  };
  const newPassword = document.getElementById("profilePassword")?.value.trim() || "";

  if (!payload.name) {
    setFormMessage("profileFormMessage", "Display name cannot be empty.", "error");
    document.getElementById("profileName")?.focus();
    return;
  }

  if (newPassword) {
    payload.password = newPassword;
  }

  try {
    setButtonBusy(submitButton, true, "Saving account...");
    setFormMessage("profileFormMessage", "");

    const data = await apiFetch("/users/me", {
      method: "PATCH",
      auth: true,
      body: payload
    });

    document.getElementById("profilePassword").value = "";
    uploadedAvatarData = "";
    setSessionUser(data.user);
    renderProfileSummary(data.user);
    renderProfilePreview(data.user);
    setFormMessage("profileFormMessage", "Account updated successfully.", "success");
  } catch (error) {
    setFormMessage("profileFormMessage", error.message, "error");
  } finally {
    setButtonBusy(submitButton, false);
  }
}

async function loadMyBookings() {
  const container = document.getElementById("myBookings");

  try {
    const data = await apiFetch("/bookings/mine", { auth: true });
    const bookings = data.bookings || [];
    renderDashboardMetrics(bookings);

    if (!bookings.length) {
      container.innerHTML = renderEmptyState(
        "No bookings yet.",
        "Reserve a departure from the tours page and your booking history will appear here."
      );
      return;
    }

    container.innerHTML = bookings
      .map((booking) => {
        const canCancel = booking.status === "pending" || booking.status === "confirmed";
        return `
          <article class="booking-item">
            <strong>${escapeHtml(booking.tour?.title || "Tour")}</strong>
            <p>${escapeHtml(booking.tour?.location || "Travel destination")}</p>
            <p class="mini-text">Travel date ${formatDate(booking.travelDate)}</p>
            <p class="mini-text">${booking.guests} travellers - ${formatCurrency(booking.totalPrice)}</p>
            <span class="status-tag status-${escapeHtml(booking.status)}">${escapeHtml(booking.status)}</span>
            ${
              canCancel
                ? `<div class="post-actions"><button class="btn btn-danger cancel-booking-btn" type="button" data-booking-id="${booking._id}">Cancel booking</button></div>`
                : ""
            }
          </article>
        `;
      })
      .join("");
  } catch (error) {
    container.innerHTML = renderEmptyState("We could not load your bookings.", error.message);
  }
}

async function cancelBooking(bookingId) {
  const confirmed = await confirmAction({
    title: "Cancel this booking?",
    description: "This will mark the reservation as cancelled inside both your dashboard and the admin console.",
    confirmText: "Cancel booking",
    tone: "danger"
  });

  if (!confirmed) {
    return;
  }

  try {
    await apiFetch(`/bookings/${bookingId}/cancel`, {
      method: "PATCH",
      auth: true
    });
    showToast("Booking cancelled successfully.", "success");
    await loadMyBookings();
  } catch (error) {
    showToast(error.message, "error");
  }
}

async function loadMyPosts() {
  const container = document.getElementById("myPosts");

  try {
    const data = await apiFetch("/posts/mine", { auth: true });
    const posts = data.posts || [];

    if (!posts.length) {
      container.innerHTML = renderEmptyState(
        "No community posts yet.",
        "Publish a note on the community page and you will be able to manage it here."
      );
      return;
    }

    container.innerHTML = posts
      .map(
        (post) => `
          <article class="post-card">
            <div class="post-head">
              <div>
                <strong>${formatDateTime(post.createdAt)}</strong>
                <p class="mini-text">${post.likesCount || 0} likes</p>
              </div>
              <span class="pill">${(post.tags || []).length} tags</span>
            </div>
            <p class="post-content">${escapeHtml(post.content)}</p>
            ${post.image ? `<img class="post-image" src="${escapeHtml(post.image)}" alt="Your post image" width="960" height="640" loading="lazy" />` : ""}
            <div class="post-actions">
              <button class="btn btn-danger delete-post-btn" type="button" data-post-id="${post._id}">Delete post</button>
            </div>
          </article>
        `
      )
      .join("");
  } catch (error) {
    container.innerHTML = renderEmptyState("We could not load your community posts.", error.message);
  }
}

async function deleteMyPost(postId) {
  const confirmed = await confirmAction({
    title: "Delete this post from your dashboard?",
    description: "The post will disappear from the community feed and cannot be restored from here.",
    confirmText: "Delete post",
    tone: "danger"
  });

  if (!confirmed) {
    return;
  }

  try {
    await apiFetch(`/posts/${postId}`, {
      method: "DELETE",
      auth: true
    });
    showToast("Community post deleted.", "success");
    await loadMyPosts();
  } catch (error) {
    showToast(error.message, "error");
  }
}

function renderProfileSummary(user) {
  const container = document.getElementById("dashboardSummary");
  if (!container) {
    return;
  }

  container.innerHTML = `
    <p class="eyebrow">Welcome back</p>
    <h2 class="section-title">${escapeHtml(user.name || "Traveller")}</h2>
    <p class="section-copy">${escapeHtml(user.bio || "Add a short travel bio to make your dashboard feel more personal.")}</p>
    <div class="chip-row">
      <span class="chip">${escapeHtml(user.role || "user")}</span>
      <span class="chip">${escapeHtml(user.email || "")}</span>
    </div>
  `;
}

function renderProfilePreview(user) {
  const container = document.getElementById("profilePreview");
  if (!container) {
    return;
  }

  container.innerHTML = `
    <div class="profile-avatar">
      <img src="${escapeHtml(user.avatar || "")}" alt="${escapeHtml(user.name || "Account avatar")}" width="480" height="480" loading="lazy" />
    </div>
    <div>
      <h3>${escapeHtml(user.name || "Traveller")}</h3>
      <p class="section-copy">${escapeHtml(user.bio || "Use this panel to preview the public face of your account profile.")}</p>
    </div>
  `;
}

function renderDashboardMetrics(bookings) {
  const container = document.getElementById("dashboardMetrics");
  if (!container) {
    return;
  }

  const pending = bookings.filter((booking) => booking.status === "pending").length;
  const confirmed = bookings.filter((booking) => booking.status === "confirmed").length;
  const totalSpend = bookings.reduce((sum, booking) => sum + Number(booking.totalPrice || 0), 0);

  const metrics = [
    { label: "Pending", value: pending },
    { label: "Confirmed", value: confirmed },
    { label: "Total spend", value: formatCurrency(totalSpend) }
  ];

  container.innerHTML = metrics
    .map(
      (metric) => `
        <article class="stat-card">
          <p>${escapeHtml(metric.label)}</p>
          <h4>${escapeHtml(String(metric.value))}</h4>
        </article>
      `
    )
    .join("");
}

function setAdminMessengerOpen(opened) {
  const shell = document.getElementById("adminMessengerShell");
  const toggle = document.getElementById("toggleAdminMessengerBtn");
  if (!shell || !toggle) {
    return;
  }

  adminMessenger.opened = Boolean(opened);
  shell.classList.toggle("hidden", !adminMessenger.opened);
  toggle.textContent = adminMessenger.opened ? t("chat.admin.hide") : t("chat.admin.toggle");

  if (adminMessenger.opened) {
    startAdminMessengerPolling();
  } else {
    stopAdminMessengerPolling();
  }
}

function startAdminMessengerPolling() {
  if (adminMessenger.pollTimer) {
    return;
  }

  adminMessenger.pollTimer = window.setInterval(() => {
    if (!adminMessenger.opened) {
      return;
    }
    void loadAdminMessenger({ forceMessages: true, silent: true });
  }, ADMIN_CHAT_POLL_INTERVAL_MS);
}

function stopAdminMessengerPolling() {
  if (!adminMessenger.pollTimer) {
    return;
  }
  window.clearInterval(adminMessenger.pollTimer);
  adminMessenger.pollTimer = null;
}

async function loadAdminMessenger({ forceMessages = false, forceThreads = false, silent = false } = {}) {
  const auth = getAuthState();
  if (!auth.user || auth.user.role !== "admin" || !auth.token) {
    return;
  }

  const threadsContainer = document.getElementById("adminDashboardThreads");
  const messagesContainer = document.getElementById("adminDashboardMessages");
  if (!threadsContainer || !messagesContainer) {
    return;
  }

  try {
    const data = await apiFetch("/chat/threads", { auth: true });
    const threads = Array.isArray(data.threads) ? data.threads : [];
    adminMessenger.threads = threads;

    if (!threads.length) {
      adminMessenger.activeConversationId = "";
      renderAdminThreads([]);
      renderAdminHeader();
      messagesContainer.innerHTML = renderEmptyState(
        t("chat.admin.emptyMessagesTitle"),
        t("chat.admin.emptyMessagesDescription")
      );
      setAdminComposerEnabled(false);
      return;
    }

    const requestedConversationId = adminMessenger.requestedConversationId;
    const hasRequested = requestedConversationId
      ? threads.some((thread) => readEntityId(thread?.conversation) === requestedConversationId)
      : false;
    const hasActive = threads.some((thread) => readEntityId(thread?.conversation) === adminMessenger.activeConversationId);

    if (hasRequested) {
      adminMessenger.activeConversationId = requestedConversationId;
      adminMessenger.requestedConversationId = "";
    } else if (!adminMessenger.activeConversationId || !hasActive || forceThreads) {
      adminMessenger.activeConversationId = readEntityId(threads[0]?.conversation);
    }

    renderAdminThreads(threads);
    const currentThreadId = messagesContainer.dataset.threadId || "";
    if (forceMessages || currentThreadId !== adminMessenger.activeConversationId) {
      await loadAdminThreadMessages(adminMessenger.activeConversationId, { silent });
    }
  } catch (error) {
    threadsContainer.innerHTML = renderEmptyState("We could not load chat threads.", error.message);
    messagesContainer.innerHTML = renderEmptyState("Chat messages are unavailable.", error.message);
    setAdminComposerEnabled(false);
  }
}

async function selectAdminThread(conversationId) {
  const normalizedConversationId = readEntityId(conversationId);
  if (!normalizedConversationId) {
    return;
  }

  adminMessenger.activeConversationId = normalizedConversationId;
  renderAdminThreads(adminMessenger.threads);
  await loadAdminThreadMessages(normalizedConversationId);
}

async function loadAdminThreadMessages(conversationId, { silent = false } = {}) {
  const container = document.getElementById("adminDashboardMessages");
  if (!container) {
    return;
  }

  if (!conversationId) {
    container.innerHTML = renderEmptyState(t("chat.admin.selectThread"), t("chat.admin.openThreadHint"));
    setAdminComposerEnabled(false);
    return;
  }

  if (!silent) {
    renderSkeleton(container, "list", 2);
  }

  try {
    const data = await apiFetch(`/chat/threads/${conversationId}/messages`, { auth: true });
    const partner = data.partner || {};
    const messages = data.messages || [];

    container.dataset.threadId = conversationId;
    renderAdminHeader(partner);
    renderAdminMessages(messages);
    setAdminComposerEnabled(true);

    adminMessenger.threads = adminMessenger.threads.map((thread) => {
      if (readEntityId(thread?.conversation) !== conversationId) {
        return thread;
      }
      return { ...thread, unreadCount: 0, partner: thread.partner || partner };
    });
    renderAdminThreads(adminMessenger.threads);
  } catch (error) {
    container.innerHTML = renderEmptyState("We could not load this conversation.", error.message);
    setAdminComposerEnabled(false);
  }
}

function renderAdminThreads(threads) {
  const container = document.getElementById("adminDashboardThreads");
  if (!container) {
    return;
  }

  if (!threads.length) {
    container.innerHTML = renderEmptyState(t("chat.admin.emptyThreadsTitle"), t("chat.admin.emptyThreadsDescription"));
    return;
  }

  container.innerHTML = threads
    .map((thread) => {
      const conversationId = readEntityId(thread?.conversation);
      const partnerName = thread.partner?.name || "Guest";
      const partnerEmail = thread.partner?.email || "";
      const lastMessageText = thread.lastMessage?.text || "No message yet.";
      const unreadCount = Number(thread.unreadCount || 0);
      const isActive = conversationId === adminMessenger.activeConversationId;
      const lastTimestamp = thread.lastMessage?.createdAt || thread.conversation?.lastMessageAt || "";

      return `
        <button
          class="chat-thread-btn ${isActive ? "active" : ""}"
          type="button"
          data-conversation-id="${conversationId}"
          aria-current="${isActive ? "true" : "false"}"
        >
          <div class="chat-thread-top">
            <strong>${escapeHtml(partnerName)}</strong>
            ${unreadCount > 0 ? `<span class="chat-unread-count">${unreadCount}</span>` : ""}
          </div>
          <p class="mini-text">${escapeHtml(partnerEmail)}</p>
          <p class="chat-thread-snippet">${escapeHtml(lastMessageText)}</p>
          <time class="mini-text" datetime="${escapeHtml(lastTimestamp)}">${escapeHtml(formatDateTime(lastTimestamp))}</time>
        </button>
      `;
    })
    .join("");
}

function renderAdminHeader(partner = null) {
  const nameNode = document.getElementById("adminDashboardPartnerName");
  const metaNode = document.getElementById("adminDashboardPartnerMeta");
  if (!nameNode || !metaNode) {
    return;
  }

  if (!partner) {
    nameNode.textContent = t("chat.admin.selectThread");
    metaNode.textContent = t("chat.admin.openThreadHint");
    return;
  }

  nameNode.textContent = partner.name || "Guest";
  metaNode.textContent = partner.email || t("chat.admin.subtitle");
}

function renderAdminMessages(messages) {
  const container = document.getElementById("adminDashboardMessages");
  if (!container) {
    return;
  }

  if (!Array.isArray(messages) || !messages.length) {
    container.innerHTML = renderEmptyState(t("chat.admin.emptyMessagesTitle"), t("chat.admin.emptyMessagesDescription"));
    return;
  }

  const currentUserId = readEntityId(getAuthState().user);
  container.innerHTML = messages
    .map((message) => {
      const senderId = readEntityId(message?.sender);
      const mine = senderId === currentUserId;
      return `
        <article class="chat-bubble ${mine ? "chat-bubble-mine" : "chat-bubble-other"}">
          <p>${escapeHtml(message.text || "")}</p>
          <time class="mini-text" datetime="${escapeHtml(message.createdAt || "")}">${escapeHtml(
        formatDateTime(message.createdAt)
      )}</time>
        </article>
      `;
    })
    .join("");

  container.scrollTop = container.scrollHeight;
}

function setAdminComposerEnabled(enabled) {
  const input = document.getElementById("adminDashboardChatInput");
  const button = document.getElementById("adminDashboardSendBtn");
  if (input) {
    input.disabled = !enabled;
  }
  if (button) {
    button.disabled = !enabled;
  }
}

async function sendAdminDashboardMessage() {
  if (!ensureAdmin()) {
    return;
  }

  if (!adminMessenger.activeConversationId) {
    showToast(t("chat.admin.selectThread"), "info");
    return;
  }

  const input = document.getElementById("adminDashboardChatInput");
  const sendButton = document.getElementById("adminDashboardSendBtn");
  const text = String(input?.value || "").trim();

  if (!text) {
    return;
  }

  try {
    setButtonBusy(sendButton, true, "Sending...");
    await apiFetch(`/chat/threads/${adminMessenger.activeConversationId}/messages`, {
      method: "POST",
      auth: true,
      body: { text }
    });
    input.value = "";
    await loadAdminMessenger({ forceMessages: true, silent: true });
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    setButtonBusy(sendButton, false);
  }
}
