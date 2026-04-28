import {
  apiFetch,
  confirmAction,
  ensureAdmin,
  escapeHtml,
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
  showToast,
  updateQueryParams
} from "/js/common.js";

const CHAT_POLL_INTERVAL_MS = 5000;
const ADMIN_QUERY = getQueryParams();

const state = {
  activeTab: ADMIN_QUERY.get("tab") || "bookings",
  requestedConversationId: readEntityId(ADMIN_QUERY.get("conversationId")),
  loadedTabs: new Set(),
  activeConversationId: "",
  chatPollTimer: null,
  threads: []
};

document.addEventListener("DOMContentLoaded", async () => {
  await initPage("admin");
  bindEvents();
  await refreshAdminPage();

  onAuthChange(async () => {
    await refreshAdminPage();
  });
});

function bindEvents() {
  document.getElementById("refreshAllAdminBtn")?.addEventListener("click", refreshAllData);
  document.getElementById("refreshAdminBookingsBtn")?.addEventListener("click", loadBookingsAndCalendar);
  document.getElementById("refreshAdminPostsBtn")?.addEventListener("click", loadAdminPosts);
  document.getElementById("refreshAdminBlogsBtn")?.addEventListener("click", loadAdminBlogs);
  document.getElementById("refreshAdminChatBtn")?.addEventListener("click", async () => {
    await loadAdminChat({ forceMessages: true, forceThreads: true });
  });

  document.getElementById("adminTabBar")?.addEventListener("click", (event) => {
    const tabButton = event.target.closest(".admin-tab-btn");
    if (!tabButton) {
      return;
    }
    switchTab(tabButton.getAttribute("data-tab"), { syncUrl: true });
  });

  document.getElementById("adminBookings")?.addEventListener("click", async (event) => {
    const button = event.target.closest(".save-booking-status-btn");
    if (!button) {
      return;
    }

    const bookingId = button.getAttribute("data-booking-id");
    const status = document.getElementById(`booking-status-${bookingId}`)?.value;
    await updateBookingStatus(bookingId, status);
  });

  document.getElementById("adminPosts")?.addEventListener("click", async (event) => {
    const deleteBtn = event.target.closest(".delete-post-btn");
    if (!deleteBtn) {
      return;
    }
    await deletePost(deleteBtn.getAttribute("data-post-id"));
  });

  document.getElementById("adminBlogs")?.addEventListener("click", async (event) => {
    const deleteBtn = event.target.closest(".delete-blog-btn");
    if (!deleteBtn) {
      return;
    }
    await deleteBlog(deleteBtn.getAttribute("data-blog-id"));
  });

  document.getElementById("adminChatThreads")?.addEventListener("click", async (event) => {
    const button = event.target.closest(".chat-thread-btn");
    if (!button) {
      return;
    }
    await selectAdminThread(button.getAttribute("data-conversation-id"));
  });

  document.getElementById("adminChatForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    await sendAdminMessage();
  });

  document.getElementById("adminChatInput")?.addEventListener("keydown", async (event) => {
    if (event.key !== "Enter" || event.shiftKey) {
      return;
    }
    event.preventDefault();
    await sendAdminMessage();
  });
}

function switchTab(tab, { syncUrl = false } = {}) {
  if (!tab) {
    return;
  }

  state.activeTab = tab;

  document.querySelectorAll(".admin-tab-btn").forEach((button) => {
    const isActive = button.getAttribute("data-tab") === tab;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-selected", String(isActive));
  });

  document.querySelectorAll(".admin-tab-panel").forEach((panel) => {
    panel.classList.toggle("active", panel.id === `tab-${tab}`);
  });

  if (syncUrl) {
    updateQueryParams({ tab }, { replace: false });
  }

  const contentVisible = !document.getElementById("adminContent")?.classList.contains("hidden");
  if (syncUrl && contentVisible) {
    void loadTabData(tab);
  }
  syncAdminChatPolling(contentVisible);
}

async function refreshAdminPage() {
  const gate = document.getElementById("adminGate");
  const content = document.getElementById("adminContent");
  const auth = getAuthState();

  if (!auth.user || auth.user.role !== "admin") {
    gate.classList.remove("hidden");
    content.classList.add("hidden");
    stopAdminChatPolling();
    return;
  }

  gate.classList.add("hidden");
  content.classList.remove("hidden");
  switchTab(state.activeTab);
  primeAdminLoadingState();
  state.loadedTabs.clear();
  await Promise.all([loadStats(), loadTabData(state.activeTab, { force: true })]);
  syncAdminChatPolling(true);
}

function primeAdminLoadingState() {
  renderSkeleton(document.getElementById("adminStats"), "stats", 6);
  renderSkeleton(document.getElementById("adminBookings"), "list", 4);
  renderSkeleton(document.getElementById("adminCalendar"), "list", 3);
  renderSkeleton(document.getElementById("adminPosts"), "list", 3);
  renderSkeleton(document.getElementById("adminBlogs"), "list", 3);
  renderSkeleton(document.getElementById("adminChatThreads"), "list", 3);
  renderSkeleton(document.getElementById("adminChatMessages"), "list", 2);
}

async function refreshAllData() {
  state.loadedTabs.clear();
  await Promise.all([
    loadStats(),
    loadBookingsAndCalendar(),
    loadAdminPosts(),
    loadAdminBlogs(),
    loadAdminChat({ forceMessages: true, forceThreads: true })
  ]);
  state.loadedTabs = new Set(["bookings", "posts", "blogs", "chat"]);
}

async function loadTabData(tab, { force = false } = {}) {
  if (!force && state.loadedTabs.has(tab)) {
    return;
  }

  if (tab === "bookings") {
    await loadBookingsAndCalendar();
  } else if (tab === "posts") {
    await loadAdminPosts();
  } else if (tab === "blogs") {
    await loadAdminBlogs();
  } else if (tab === "chat") {
    await loadAdminChat({ forceMessages: true });
  }

  state.loadedTabs.add(tab);
}

async function loadStats() {
  const container = document.getElementById("adminStats");

  try {
    const data = await apiFetch("/admin/stats", { auth: true });
    const stats = data.stats || {};
    renderSummaryBar(stats);

    const cards = [
      ["Total users", stats.totalUsers || 0],
      ["Total tours", stats.totalTours || 0],
      ["Total bookings", stats.totalBookings || 0],
      ["Upcoming bookings", stats.upcomingBookings || 0],
      ["Community posts", stats.totalPosts || 0],
      ["Editorial stories", stats.totalBlogs || 0],
      ["Revenue", formatCurrency(stats.revenue || 0)]
    ];

    container.innerHTML = cards
      .map(
        ([label, value]) => `
          <article class="stat-card">
            <p>${escapeHtml(String(label))}</p>
            <h4>${escapeHtml(String(value))}</h4>
          </article>
        `
      )
      .join("");
  } catch (error) {
    container.innerHTML = renderEmptyState("We could not load admin stats.", error.message);
  }
}

async function loadBookingsAndCalendar() {
  const bookingsContainer = document.getElementById("adminBookings");
  const calendarContainer = document.getElementById("adminCalendar");

  try {
    const [bookingsData, calendarData] = await Promise.all([
      apiFetch("/bookings", { auth: true }),
      apiFetch("/admin/calendar", { auth: true })
    ]);

    renderBookingCards(bookingsContainer, bookingsData.bookings || []);
    renderCalendar(calendarContainer, calendarData.bookings || []);
    state.loadedTabs.add("bookings");
  } catch (error) {
    bookingsContainer.innerHTML = renderEmptyState("We could not load booking operations.", error.message);
    calendarContainer.innerHTML = renderEmptyState("We could not load the travel calendar.", error.message);
  }
}

function renderBookingCards(container, bookings) {
  if (!bookings.length) {
    container.innerHTML = renderEmptyState("No bookings available.", "New reservations will appear here as soon as travellers confirm them.");
    return;
  }

  const statusOptions = ["pending", "confirmed", "cancelled", "completed"];
  container.innerHTML = `
    <div class="admin-booking-list">
      ${bookings
        .map((booking) => {
          const optionHtml = statusOptions
            .map(
              (status) => `
                <option value="${status}" ${status === booking.status ? "selected" : ""}>
                  ${status}
                </option>
              `
            )
            .join("");

          return `
            <article class="admin-booking-card">
              <div class="admin-booking-head">
                <div>
                  <strong>${escapeHtml(booking.user?.name || "Traveller")}</strong>
                  <p class="mini-text">${escapeHtml(booking.user?.email || "")}</p>
                </div>
                <span class="status-tag status-${escapeHtml(booking.status)}">${escapeHtml(booking.status)}</span>
              </div>
              <div class="card-meta">
                <span>${escapeHtml(booking.tour?.title || "Tour")}</span>
                <span>${escapeHtml(booking.tour?.location || "Destination")}</span>
              </div>
              <p class="mini-text">Travel date ${formatDate(booking.travelDate)} - ${booking.guests} travellers - ${formatCurrency(
            booking.totalPrice
          )}</p>
              <div class="admin-row-actions">
                <select id="booking-status-${booking._id}">${optionHtml}</select>
                <button class="btn btn-primary save-booking-status-btn" type="button" data-booking-id="${booking._id}">
                  Save status
                </button>
              </div>
            </article>
          `;
        })
        .join("")}
    </div>
  `;
}

function renderCalendar(container, bookings) {
  if (!bookings.length) {
    container.innerHTML = renderEmptyState("No upcoming schedule found.", "Confirmed and pending trips will populate this calendar list.");
    return;
  }

  container.innerHTML = `
    <div class="calendar-stack">
      ${bookings
        .map(
          (booking) => `
            <article class="calendar-item">
              <strong>${formatDate(booking.travelDate)}</strong>
              <p>${escapeHtml(booking.tour?.title || "Tour")} - ${escapeHtml(booking.tour?.location || "Destination")}</p>
              <p class="mini-text">${escapeHtml(booking.user?.name || "Traveller")} - ${escapeHtml(booking.user?.email || "")}</p>
            </article>
          `
        )
        .join("")}
    </div>
  `;
}

async function loadAdminPosts() {
  const container = document.getElementById("adminPosts");

  try {
    const data = await apiFetch("/posts?limit=40");
    const posts = data.posts || [];

    if (!posts.length) {
      container.innerHTML = renderEmptyState("No community posts to moderate.", "Fresh traveller stories will appear here when the feed is active.");
      return;
    }

    container.innerHTML = posts
      .map(
        (post) => `
          <article class="post-card admin-moderation-card">
            <div class="post-head">
              <div>
                <strong>${escapeHtml(post.author?.name || "Traveller")}</strong>
                <p class="mini-text">${escapeHtml(post.author?.role || "user")} - ${formatDateTime(post.createdAt)}</p>
              </div>
              <button class="btn btn-danger delete-post-btn" type="button" data-post-id="${post._id}">Delete</button>
            </div>
            <p class="post-content">${escapeHtml(post.content)}</p>
            <div class="chip-row">
              ${(post.tags || []).map((tag) => `<span class="chip">#${escapeHtml(tag)}</span>`).join("")}
            </div>
          </article>
        `
      )
      .join("");
    state.loadedTabs.add("posts");
  } catch (error) {
    container.innerHTML = renderEmptyState("We could not load community moderation.", error.message);
  }
}

async function loadAdminBlogs() {
  const container = document.getElementById("adminBlogs");

  try {
    const data = await apiFetch("/blogs");
    const blogs = data.blogs || [];

    if (!blogs.length) {
      container.innerHTML = renderEmptyState("No editorial stories to moderate.", "Published admin stories will appear here for quick cleanup actions.");
      return;
    }

    container.innerHTML = `
      <div class="blog-admin-list">
        ${blogs
          .map(
            (blog) => `
              <article class="blog-admin-item">
                <div>
                  <strong>${escapeHtml(blog.title)}</strong>
                  <p class="mini-text">${formatDate(blog.publishedAt)} - ${escapeHtml(blog.location || "Travel guide")}</p>
                </div>
                <button class="btn btn-danger delete-blog-btn" type="button" data-blog-id="${blog._id}">Delete</button>
              </article>
            `
          )
          .join("")}
      </div>
    `;
    state.loadedTabs.add("blogs");
  } catch (error) {
    container.innerHTML = renderEmptyState("We could not load editorial moderation.", error.message);
  }
}

async function loadAdminChat({ forceMessages = false, forceThreads = false, silent = false } = {}) {
  const threadsContainer = document.getElementById("adminChatThreads");
  const messagesContainer = document.getElementById("adminChatMessages");

  try {
    const data = await apiFetch("/chat/threads", { auth: true });
    const threads = Array.isArray(data.threads) ? data.threads : [];
    state.threads = threads;

    if (!threads.length) {
      state.activeConversationId = "";
      renderAdminChatThreads([]);
      renderAdminChatHeader();
      messagesContainer.innerHTML = renderEmptyState(
        "No guest conversations yet.",
        "Guest messages will appear here as soon as they send the first support message."
      );
      setAdminComposerEnabled(false);
      state.loadedTabs.add("chat");
      return;
    }

    const requestedConversationId = state.requestedConversationId;
    const hasRequested = requestedConversationId
      ? threads.some((thread) => readEntityId(thread?.conversation) === requestedConversationId)
      : false;
    const hasActiveThread = threads.some((thread) => readEntityId(thread?.conversation) === state.activeConversationId);

    if (hasRequested) {
      state.activeConversationId = requestedConversationId;
      state.requestedConversationId = "";
    } else if (!state.activeConversationId || !hasActiveThread || forceThreads) {
      state.activeConversationId = readEntityId(threads[0]?.conversation);
    }

    renderAdminChatThreads(threads);

    const currentThreadId = messagesContainer.dataset.threadId || "";
    if (forceMessages || currentThreadId !== state.activeConversationId || !state.loadedTabs.has("chat")) {
      await loadAdminThreadMessages(state.activeConversationId, { silent });
    }

    state.loadedTabs.add("chat");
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

  state.activeConversationId = normalizedConversationId;
  renderAdminChatThreads(state.threads);
  await loadAdminThreadMessages(normalizedConversationId);
}

async function loadAdminThreadMessages(conversationId, { silent = false } = {}) {
  const container = document.getElementById("adminChatMessages");
  if (!conversationId) {
    container.innerHTML = renderEmptyState("Select a conversation.", "Choose a thread from the left column to open messages.");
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
    renderAdminChatHeader(partner);
    renderAdminMessages(messages);
    setAdminComposerEnabled(true);

    state.threads = state.threads.map((thread) => {
      if (readEntityId(thread?.conversation) !== conversationId) {
        return thread;
      }

      return {
        ...thread,
        partner: thread.partner || partner,
        unreadCount: 0
      };
    });
    renderAdminChatThreads(state.threads);
  } catch (error) {
    container.innerHTML = renderEmptyState("We could not load this conversation.", error.message);
    setAdminComposerEnabled(false);
  }
}

function renderAdminChatThreads(threads) {
  const container = document.getElementById("adminChatThreads");
  if (!container) {
    return;
  }

  if (!threads.length) {
    container.innerHTML = renderEmptyState("No active threads.", "Guest support chats will appear here.");
    return;
  }

  container.innerHTML = threads
    .map((thread) => {
      const conversationId = readEntityId(thread?.conversation);
      const partnerName = thread.partner?.name || "Guest";
      const partnerEmail = thread.partner?.email || "";
      const lastMessageText = thread.lastMessage?.text || "No message yet.";
      const unreadCount = Number(thread.unreadCount || 0);
      const isActive = conversationId === state.activeConversationId;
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

function renderAdminChatHeader(partner = null) {
  const nameNode = document.getElementById("adminChatPartnerName");
  const metaNode = document.getElementById("adminChatPartnerMeta");
  if (!nameNode || !metaNode) {
    return;
  }

  if (!partner) {
    nameNode.textContent = "Select a guest";
    metaNode.textContent = "Open a conversation to review messages.";
    return;
  }

  nameNode.textContent = partner.name || "Guest";
  metaNode.textContent = partner.email || "Conversation active";
}

function renderAdminMessages(messages) {
  const container = document.getElementById("adminChatMessages");
  if (!container) {
    return;
  }

  if (!Array.isArray(messages) || !messages.length) {
    container.innerHTML = renderEmptyState("No messages yet.", "Use the composer below to send the first reply.");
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
  const input = document.getElementById("adminChatInput");
  const sendButton = document.getElementById("adminChatSendBtn");
  if (input) {
    input.disabled = !enabled;
  }
  if (sendButton) {
    sendButton.disabled = !enabled;
  }
}

async function sendAdminMessage() {
  if (!ensureAdmin()) {
    return;
  }

  if (!state.activeConversationId) {
    showToast("Please select a conversation first.", "info");
    return;
  }

  const input = document.getElementById("adminChatInput");
  const sendButton = document.getElementById("adminChatSendBtn");
  const text = String(input?.value || "").trim();

  if (!text) {
    return;
  }

  try {
    setButtonBusy(sendButton, true, "Sending...");
    await apiFetch(`/chat/threads/${state.activeConversationId}/messages`, {
      method: "POST",
      auth: true,
      body: { text }
    });
    input.value = "";
    await loadAdminChat({ forceMessages: true, silent: true });
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    setButtonBusy(sendButton, false);
  }
}

function syncAdminChatPolling(contentVisible) {
  if (!contentVisible || state.activeTab !== "chat") {
    stopAdminChatPolling();
    return;
  }
  startAdminChatPolling();
}

function startAdminChatPolling() {
  if (state.chatPollTimer) {
    return;
  }

  state.chatPollTimer = window.setInterval(() => {
    void loadAdminChat({ forceMessages: true, silent: true });
  }, CHAT_POLL_INTERVAL_MS);
}

function stopAdminChatPolling() {
  if (!state.chatPollTimer) {
    return;
  }
  window.clearInterval(state.chatPollTimer);
  state.chatPollTimer = null;
}

async function updateBookingStatus(bookingId, status) {
  if (!ensureAdmin()) {
    return;
  }

  try {
    await apiFetch(`/bookings/${bookingId}/status`, {
      method: "PATCH",
      auth: true,
      body: { status }
    });
    showToast("Booking status updated successfully.", "success");
    await Promise.all([loadBookingsAndCalendar(), loadStats()]);
  } catch (error) {
    showToast(error.message, "error");
  }
}

async function deletePost(postId) {
  if (!ensureAdmin()) {
    return;
  }

  const confirmed = await confirmAction({
    title: "Delete this community post?",
    description: "This moderation action removes the post from the public feed immediately.",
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
    await Promise.all([loadAdminPosts(), loadStats()]);
  } catch (error) {
    showToast(error.message, "error");
  }
}

async function deleteBlog(blogId) {
  if (!ensureAdmin()) {
    return;
  }

  const confirmed = await confirmAction({
    title: "Delete this editorial story?",
    description: "This removes the story from the public blog grid and the admin moderation panel.",
    confirmText: "Delete story",
    tone: "danger"
  });

  if (!confirmed) {
    return;
  }

  try {
    await apiFetch(`/blogs/${blogId}`, {
      method: "DELETE",
      auth: true
    });
    showToast("Story deleted.", "success");
    await Promise.all([loadAdminBlogs(), loadStats()]);
  } catch (error) {
    showToast(error.message, "error");
  }
}

function renderSummaryBar(stats) {
  const container = document.getElementById("adminSummaryBar");
  if (!container) {
    return;
  }

  const items = [
    { label: "Bookings in motion", value: `${stats.upcomingBookings || 0} active` },
    { label: "Community volume", value: `${stats.totalPosts || 0} posts` },
    { label: "Editorial desk", value: `${stats.totalBlogs || 0} stories` },
    { label: "Tracked revenue", value: formatCurrency(stats.revenue || 0) }
  ];

  container.innerHTML = items
    .map(
      (item) => `
        <article class="trust-card">
          <strong>${escapeHtml(item.value)}</strong>
          <p>${escapeHtml(item.label)}</p>
        </article>
      `
    )
    .join("");
}
