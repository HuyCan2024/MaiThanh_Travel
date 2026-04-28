import {
  applySettingsToDocument,
  getAppSettings,
  getCurrentCurrency,
  getCurrentDateStyle,
  getCurrentLanguage,
  getCurrentTimeStyle,
  onAppSettingsChange
} from "/js/app-settings.js";
import { applyI18n, t } from "/js/i18n.js";

const API_BASE = "/api";
const TOKEN_KEY = "travel_token";
const USER_KEY = "travel_user";
const SUPPORT_POLL_MS = 12000;
const NOTIFICATION_POLL_MS = 25000;

const state = {
  token: localStorage.getItem(TOKEN_KEY) || "",
  user: null
};

const runtime = {
  activePageKey: "home",
  settingsUnsubscribe: null,
  headerScrollBound: false,
  storageSyncBound: false,
  support: {
    conversationId: "",
    pollTimer: null,
    opened: false,
    lastInboundMessageId: "",
    intentApplied: false
  },
  notifications: {
    pollTimer: null,
    opened: false,
    unreadCount: 0,
    items: [],
    hydrated: false
  }
};

const authListeners = new Set();
const modalState = {
  authMode: "login",
  confirmResolver: null
};

try {
  const raw = localStorage.getItem(USER_KEY);
  state.user = raw ? JSON.parse(raw) : null;
} catch (error) {
  state.user = null;
}

const NAV_ITEMS = [
  { key: "home", href: "/", labelKey: "nav.home" },
  { key: "tours", href: "/tours", labelKey: "nav.tours" },
  { key: "community", href: "/community", labelKey: "nav.community" },
  { key: "blogs", href: "/blogs", labelKey: "nav.blogs" },
  { key: "dashboard", href: "/dashboard", labelKey: "nav.dashboard" },
  { key: "settings", href: "/settings", labelKey: "nav.settings" },
  { key: "admin", href: "/admin", labelKey: "nav.admin" }
];

export async function initPage(activeKey) {
  runtime.activePageKey = activeKey || "home";
  applySettingsToDocument(getAppSettings());
  renderHeader(runtime.activePageKey);
  renderGlobalUi();
  bindHeaderEvents();
  bindHeaderScrollEffects();
  bindModalEvents();
  bindImageFallbacks();
  bindSupportWidgetEvents();
  bindAuthStorageSync();
  applyI18n(document);

  if (runtime.settingsUnsubscribe) {
    runtime.settingsUnsubscribe();
    runtime.settingsUnsubscribe = null;
  }

  runtime.settingsUnsubscribe = onAppSettingsChange(() => {
    applySettingsToDocument(getAppSettings());
    renderHeader(runtime.activePageKey);
    bindHeaderEvents();
    applyAuthModeUi();
    refreshConfirmModalCopy();
    refreshSupportWidgetCopy();
    syncAuthUI();
    applyI18n(document);
  });

  if (state.token) {
    syncAuthUI();
    refreshCurrentUser().catch(() => {});
  } else {
    syncAuthUI();
  }

  return { state };
}

export function onAuthChange(listener) {
  authListeners.add(listener);
  return () => authListeners.delete(listener);
}

export function getAuthState() {
  return {
    token: state.token,
    user: state.user
  };
}

export function readEntityId(value) {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }

  if (typeof value === "object") {
    if (value._id !== null && value._id !== undefined) {
      return String(value._id);
    }
    if (value.id !== null && value.id !== undefined) {
      return String(value.id);
    }
  }

  return "";
}

export function ensureLoggedIn(message = t("toast.loginRequired")) {
  if (!state.user || !state.token) {
    showToast(message, "info");
    openAuthModal("login");
    return false;
  }
  return true;
}

export function ensureAdmin(message = t("toast.adminRequired")) {
  if (!ensureLoggedIn(t("toast.adminRequired"))) {
    return false;
  }
  if (state.user.role !== "admin") {
    showToast(message, "error");
    return false;
  }
  return true;
}

export async function apiFetch(path, options = {}) {
  const { method = "GET", auth = false, body } = options;
  const headers = {};

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (auth && state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch (error) {
    throw new Error("Unable to connect to API. Check backend deployment and /api proxy configuration.");
  }

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json") ? await response.json().catch(() => ({})) : {};

  if (!response.ok) {
    if (auth && (response.status === 401 || response.status === 403)) {
      handleAuthFailure();
    }
    const fallbackMessage =
      response.status === 404
        ? "API route not found. If frontend is on Netlify, configure /api proxy to your backend."
        : `Request failed (${response.status}). Please try again.`;
    throw new Error(data.message || fallbackMessage);
  }

  return data;
}

const getLocaleForLanguage = (language) => (String(language || "en").startsWith("vi") ? "vi-VN" : "en-US");

export function formatDate(value) {
  if (!value) {
    return "N/A";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "N/A";
  }

  const locale = getLocaleForLanguage(getCurrentLanguage());
  return new Intl.DateTimeFormat(locale, {
    dateStyle: getCurrentDateStyle()
  }).format(date);
}

export function formatDateTime(value) {
  if (!value) {
    return "N/A";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "N/A";
  }

  const locale = getLocaleForLanguage(getCurrentLanguage());
  return new Intl.DateTimeFormat(locale, {
    dateStyle: getCurrentDateStyle(),
    timeStyle: getCurrentTimeStyle()
  }).format(date);
}

export function formatCurrency(value, currency = getCurrentCurrency()) {
  const amount = Number(value);
  const locale = getLocaleForLanguage(getCurrentLanguage());
  const normalizedAmount = Number.isFinite(amount) ? amount : 0;

  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "VND" ? 0 : 2
  }).format(normalizedAmount);
}

export function formatCompactNumber(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) {
    return "0";
  }

  const locale = getLocaleForLanguage(getCurrentLanguage());
  return new Intl.NumberFormat(locale, {
    notation: "compact",
    maximumFractionDigits: 1
  }).format(amount);
}

export function escapeHtml(input = "") {
  return String(input)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function showToast(message, type = "info") {
  const container = document.getElementById("toastContainer");
  if (!container) {
    return;
  }

  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.setAttribute("role", "status");
  toast.textContent = message;
  container.appendChild(toast);
  window.setTimeout(() => toast.remove(), 3600);
}

export function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) {
    return;
  }

  modal.classList.remove("hidden");
  syncBodyScrollLock();

  const firstFocusable = modal.querySelector(
    'input:not([type="hidden"]), textarea, select, button:not([disabled]), a[href]'
  );
  firstFocusable?.focus();
}

export function closeModal(id) {
  const modal = document.getElementById(id);
  if (!modal) {
    return;
  }

  modal.classList.add("hidden");
  syncBodyScrollLock();

  if (
    id === "confirmModal" &&
    modalState.confirmResolver &&
    modal.dataset.confirmAction !== "approved"
  ) {
    modalState.confirmResolver(false);
    modalState.confirmResolver = null;
  }

  if (id === "confirmModal") {
    delete modal.dataset.confirmAction;
  }
}

export function setFormMessage(id, message = "", type = "info") {
  const target = document.getElementById(id);
  if (!target) {
    return;
  }

  target.textContent = message;
  target.className = `form-message ${message ? `form-message-${type}` : ""}`;
}

export function setButtonBusy(button, isBusy, busyLabel = "Loading...") {
  if (!button) {
    return;
  }

  if (isBusy) {
    if (!button.dataset.originalLabel) {
      button.dataset.originalLabel = button.textContent;
    }
    button.disabled = true;
    button.textContent = busyLabel;
    button.setAttribute("aria-busy", "true");
    return;
  }

  button.disabled = false;
  button.removeAttribute("aria-busy");
  if (button.dataset.originalLabel) {
    button.textContent = button.dataset.originalLabel;
    delete button.dataset.originalLabel;
  }
}

export function renderSkeleton(container, variant = "card", count = 3) {
  if (!container) {
    return;
  }

  if (variant === "stats") {
    container.innerHTML = Array.from({ length: count })
      .map(
        () => `
          <article class="stat-card skeleton-card">
            <span class="skeleton skeleton-line short"></span>
            <span class="skeleton skeleton-line medium"></span>
          </article>
        `
      )
      .join("");
    return;
  }

  if (variant === "list") {
    container.innerHTML = Array.from({ length: count })
      .map(
        () => `
          <article class="panel skeleton-card">
            <span class="skeleton skeleton-line short"></span>
            <span class="skeleton skeleton-line long"></span>
            <span class="skeleton skeleton-line medium"></span>
          </article>
        `
      )
      .join("");
    return;
  }

  container.innerHTML = Array.from({ length: count })
    .map(
      () => `
        <article class="card skeleton-card">
          <div class="media-skeleton skeleton"></div>
          <div class="card-body">
            <span class="skeleton skeleton-line short"></span>
            <span class="skeleton skeleton-line medium"></span>
            <span class="skeleton skeleton-line long"></span>
          </div>
        </article>
      `
    )
    .join("");
}

export function renderEmptyState(title, description = "") {
  return `
    <div class="empty-state-card">
      <h3>${escapeHtml(title)}</h3>
      ${description ? `<p>${escapeHtml(description)}</p>` : ""}
    </div>
  `;
}

export async function fileToDataUrl(file) {
  if (!file) {
    return "";
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("We could not read the selected image."));
    reader.readAsDataURL(file);
  });
}

export function getQueryParams() {
  return new URLSearchParams(window.location.search);
}

export function updateQueryParams(updates, { replace = true } = {}) {
  const params = new URLSearchParams(window.location.search);

  Object.entries(updates).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") {
      params.delete(key);
      return;
    }
    params.set(key, String(value));
  });

  const query = params.toString();
  const nextUrl = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash || ""}`;

  if (replace) {
    window.history.replaceState({}, "", nextUrl);
  } else {
    window.history.pushState({}, "", nextUrl);
  }
}

export async function confirmAction({
  title = t("confirm.title"),
  description = t("confirm.description"),
  confirmText = t("confirm.confirm"),
  tone = "danger"
} = {}) {
  const modal = document.getElementById("confirmModal");
  const titleNode = document.getElementById("confirmTitle");
  const descriptionNode = document.getElementById("confirmDescription");
  const confirmButton = document.getElementById("confirmApproveBtn");

  if (!modal || !titleNode || !descriptionNode || !confirmButton) {
    return window.confirm(`${title}\n\n${description}`);
  }

  titleNode.textContent = title;
  descriptionNode.textContent = description;
  confirmButton.textContent = confirmText;
  confirmButton.className = `btn ${tone === "danger" ? "btn-danger" : "btn-primary"}`;

  return new Promise((resolve) => {
    modalState.confirmResolver = resolve;
    openModal("confirmModal");
  });
}

export function setSessionUser(user) {
  if (!state.token) {
    return;
  }

  const previousSnapshot = JSON.stringify(state.user);
  const nextSnapshot = JSON.stringify(user);

  state.user = user;
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  syncAuthUI();
  if (previousSnapshot !== nextSnapshot) {
    notifyAuthChange();
  }
}

function renderHeader(activeKey) {
  const header = document.getElementById("siteHeader");
  if (!header) {
    return;
  }

  const navHtml = NAV_ITEMS.map((item) => {
    const hiddenClass = item.key === "admin" ? "hidden" : "";
    const isActive = item.key === activeKey;
    return `<a href="${item.href}" class="header-link ${isActive ? "active" : ""} ${hiddenClass}" data-nav-key="${item.key}">${escapeHtml(
      t(item.labelKey)
    )}</a>`;
  }).join("");

  header.className = "site-header";
  header.innerHTML = `
    <a class="skip-link" href="#mainContent">Skip to main content</a>
    <div class="container header-wrap">
      <a class="brand" href="/" translate="no" aria-label="Travel Glow home">
        <span class="brand-badge">TG</span>
        <span class="brand-copy">
          <strong>Travel Glow</strong>
          <small>${escapeHtml(t("header.brandTagline"))}</small>
        </span>
      </a>
      <button
        class="menu-btn"
        id="menuBtn"
        type="button"
        aria-label="Open navigation"
        aria-controls="mainNav"
        aria-expanded="false"
      >
        <span></span><span></span><span></span>
      </button>
      <nav class="header-nav" id="mainNav" aria-label="Primary navigation">
        ${navHtml}
      </nav>
      <div class="header-actions">
        <div class="notification-center hidden" id="notificationCenter">
          <button
            class="notification-bell-btn"
            id="notificationBellBtn"
            type="button"
            aria-label="${escapeHtml(t("notifications.openLabel"))}"
            aria-expanded="false"
            aria-controls="notificationPanel"
          >
            <span class="notification-bell-icon" aria-hidden="true">&#128276;</span>
            <span class="notification-badge hidden" id="notificationUnreadBadge">0</span>
          </button>
          <section
            class="notification-panel hidden"
            id="notificationPanel"
            role="dialog"
            aria-label="${escapeHtml(t("notifications.title"))}"
          >
            <header class="notification-panel-head">
              <div>
                <p class="eyebrow">${escapeHtml(t("notifications.eyebrow"))}</p>
                <h3>${escapeHtml(t("notifications.title"))}</h3>
              </div>
              <button class="btn btn-ghost notification-mark-all-btn" id="notificationMarkAllBtn" type="button">
                ${escapeHtml(t("notifications.markAll"))}
              </button>
            </header>
            <div class="notification-list" id="notificationList"></div>
            <footer class="notification-panel-foot">
              <a class="btn btn-ghost btn-full" href="/dashboard">${escapeHtml(t("notifications.viewAll"))}</a>
            </footer>
          </section>
        </div>
        <button class="btn btn-ghost" id="loginBtn" type="button" data-testid="login-open-btn">${escapeHtml(t("header.login"))}</button>
        <button class="btn btn-primary" id="registerBtn" type="button" data-testid="register-open-btn">${escapeHtml(
          t("header.register")
        )}</button>
        <a class="btn btn-ghost hidden" href="/dashboard" id="myAccountBtn" data-testid="account-btn">${escapeHtml(
          t("header.account")
        )}</a>
        <button class="btn btn-danger hidden" id="logoutBtn" type="button" data-testid="logout-btn">${escapeHtml(
          t("header.logout")
        )}</button>
      </div>
    </div>
  `;
}

function renderGlobalUi() {
  const mount = document.getElementById("authMount");
  if (!mount) {
    return;
  }

  mount.innerHTML = `
    <div class="modal hidden" id="authModal" role="dialog" aria-modal="true" aria-labelledby="authTitle">
      <div class="modal-card">
        <button class="modal-close" data-close-modal="authModal" type="button" aria-label="Close sign in dialog">
          &times;
        </button>
        <p class="eyebrow" id="authEyebrow">${escapeHtml(t("auth.memberAccess"))}</p>
        <h2 id="authTitle">${escapeHtml(t("auth.titleLogin"))}</h2>
        <p class="modal-copy" id="authSubtitle">${escapeHtml(t("auth.subtitleLogin"))}</p>
        <form id="authForm" novalidate>
          <div class="field hidden" id="authNameField">
            <label for="authName" id="authNameLabel">${escapeHtml(t("auth.nameLabel"))}</label>
            <input id="authName" name="name" type="text" autocomplete="name" placeholder="${escapeHtml(t("auth.namePlaceholder"))}" />
          </div>
          <div class="field">
            <label for="authEmail" id="authEmailLabel">${escapeHtml(t("auth.emailLabel"))}</label>
            <input
              id="authEmail"
              name="email"
              type="email"
              required
              autocomplete="email"
              spellcheck="false"
              inputmode="email"
              placeholder="you@example.com"
              data-testid="auth-email"
            />
          </div>
          <div class="field">
            <label for="authPassword" id="authPasswordLabel">${escapeHtml(t("auth.passwordLabel"))}</label>
            <input
              id="authPassword"
              name="password"
              type="password"
              required
              autocomplete="current-password"
              placeholder="${escapeHtml(t("auth.passwordPlaceholder"))}"
              data-testid="auth-password"
            />
          </div>
          <p class="form-message" id="authFormMessage" aria-live="polite"></p>
          <button class="btn btn-primary btn-full" id="authSubmitBtn" type="submit" data-testid="auth-submit-btn">
            ${escapeHtml(t("auth.submitLogin"))}
          </button>
        </form>
        <button class="btn btn-ghost btn-full" id="switchAuthBtn" type="button">${escapeHtml(t("auth.switchToRegister"))}</button>
      </div>
    </div>

    <div class="modal hidden" id="confirmModal" role="dialog" aria-modal="true" aria-labelledby="confirmTitle">
      <div class="modal-card modal-card-compact">
        <button class="modal-close" data-close-modal="confirmModal" type="button" aria-label="Close confirmation dialog">
          &times;
        </button>
        <p class="eyebrow">${escapeHtml(t("confirm.title"))}</p>
        <h2 id="confirmTitle">${escapeHtml(t("confirm.title"))}</h2>
        <p class="modal-copy" id="confirmDescription">${escapeHtml(t("confirm.description"))}</p>
        <div class="modal-actions">
          <button class="btn btn-ghost" id="confirmCancelBtn" type="button">${escapeHtml(t("confirm.cancel"))}</button>
          <button class="btn btn-danger" id="confirmApproveBtn" type="button">${escapeHtml(t("confirm.confirm"))}</button>
        </div>
      </div>
    </div>

    <div class="support-widget hidden" id="supportWidget">
      <button class="support-fab" id="supportFabBtn" type="button" aria-expanded="false" aria-controls="supportChatPop">
        <span class="support-fab-icon" aria-hidden="true">C</span>
        <span class="support-fab-label" id="supportFabLabel">${escapeHtml(t("chat.guest.open"))}</span>
      </button>

      <section class="support-chat-pop hidden" id="supportChatPop" aria-label="${escapeHtml(t("chat.guest.open"))}">
        <div class="support-chat-head">
          <div>
            <p class="eyebrow" id="supportWidgetEyebrow">${escapeHtml(t("chat.guest.open"))}</p>
            <h3 id="supportWidgetTitle">${escapeHtml(t("chat.guest.title"))}</h3>
          </div>
          <button class="modal-close support-chat-close" id="supportWidgetCloseBtn" type="button" aria-label="${escapeHtml(
            t("chat.guest.close")
          )}">
            &times;
          </button>
        </div>
        <p class="mini-text" id="supportWidgetSubtitle">${escapeHtml(t("chat.guest.subtitle"))}</p>
        <div class="chat-messages support-widget-messages" id="supportWidgetMessages"></div>
        <form class="chat-composer" id="supportWidgetForm">
          <textarea
            id="supportWidgetInput"
            name="message"
            rows="2"
            maxlength="2000"
            placeholder="${escapeHtml(t("chat.guest.placeholder"))}"
            aria-label="${escapeHtml(t("chat.guest.placeholder"))}"
            required
          ></textarea>
          <button class="btn btn-primary" id="supportWidgetSendBtn" type="submit">${escapeHtml(t("chat.guest.send"))}</button>
        </form>
      </section>
    </div>
  `;

  applyAuthModeUi();
  refreshConfirmModalCopy();
  refreshSupportWidgetCopy();
}

function bindHeaderEvents() {
  document.getElementById("menuBtn")?.addEventListener("click", () => {
    const nav = document.getElementById("mainNav");
    const button = document.getElementById("menuBtn");
    const isOpen = nav?.classList.toggle("open");
    button?.setAttribute("aria-expanded", String(Boolean(isOpen)));
  });

  document.getElementById("mainNav")?.addEventListener("click", (event) => {
    if (!event.target.closest("a")) {
      return;
    }

    document.getElementById("mainNav")?.classList.remove("open");
    document.getElementById("menuBtn")?.setAttribute("aria-expanded", "false");
  });

  document.getElementById("loginBtn")?.addEventListener("click", () => openAuthModal("login"));
  document.getElementById("registerBtn")?.addEventListener("click", () => openAuthModal("register"));
  document.getElementById("logoutBtn")?.addEventListener("click", logout);
  document.getElementById("notificationBellBtn")?.addEventListener("click", async () => {
    const shouldOpen = !runtime.notifications.opened;
    toggleNotificationPanel(shouldOpen);
    if (shouldOpen) {
      await loadNotifications();
      await refreshNotificationUnreadCount();
    }
  });
  document.getElementById("notificationMarkAllBtn")?.addEventListener("click", markAllNotificationsAsRead);
  document.getElementById("notificationList")?.addEventListener("click", handleNotificationListClick);
  syncHeaderScrolledState();
}

function bindHeaderScrollEffects() {
  syncHeaderScrolledState();
  if (runtime.headerScrollBound) {
    return;
  }

  runtime.headerScrollBound = true;
  window.addEventListener("scroll", syncHeaderScrolledState, { passive: true });
}

function syncHeaderScrolledState() {
  const header = document.querySelector(".site-header");
  if (!header) {
    return;
  }
  header.classList.toggle("is-scrolled", window.scrollY > 10);
}

function bindModalEvents() {
  document.getElementById("authForm")?.addEventListener("submit", submitAuth);
  document.getElementById("switchAuthBtn")?.addEventListener("click", () => {
    modalState.authMode = modalState.authMode === "login" ? "register" : "login";
    applyAuthModeUi();
  });

  document.getElementById("confirmCancelBtn")?.addEventListener("click", () => closeModal("confirmModal"));
  document.getElementById("confirmApproveBtn")?.addEventListener("click", () => {
    const modal = document.getElementById("confirmModal");
    if (modal) {
      modal.dataset.confirmAction = "approved";
    }

    const resolver = modalState.confirmResolver;
    closeModal("confirmModal");
    if (resolver) {
      modalState.confirmResolver = null;
      resolver(true);
    }
  });

  document.querySelectorAll("[data-close-modal]").forEach((button) => {
    button.addEventListener("click", () => closeModal(button.getAttribute("data-close-modal")));
  });

  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      document.querySelectorAll(".modal:not(.hidden)").forEach((modal) => {
        closeModal(modal.id);
      });

      if (runtime.support.opened) {
        toggleSupportPopup(false);
      }

      if (runtime.notifications.opened) {
        toggleNotificationPanel(false);
      }
    }
  });

  window.addEventListener("click", (event) => {
    document.querySelectorAll(".modal:not(.hidden)").forEach((modal) => {
      if (event.target === modal) {
        closeModal(modal.id);
      }
    });

    if (!runtime.notifications.opened) {
      return;
    }

    const center = document.getElementById("notificationCenter");
    if (!center || center.contains(event.target)) {
      if (!runtime.support.opened) {
        return;
      }
    } else {
      toggleNotificationPanel(false);
    }

    if (!runtime.support.opened) {
      return;
    }

    const supportWidget = document.getElementById("supportWidget");
    if (!supportWidget || supportWidget.contains(event.target)) {
      return;
    }
    toggleSupportPopup(false);
  });
}

function bindSupportWidgetEvents() {
  document.getElementById("supportFabBtn")?.addEventListener("click", async () => {
    const isOpening = !runtime.support.opened;
    toggleSupportPopup(isOpening);
    if (isOpening) {
      await loadSupportWidgetMessages({ allowConversationBootstrap: true });
    }
  });

  document.getElementById("supportWidgetCloseBtn")?.addEventListener("click", () => toggleSupportPopup(false));

  document.getElementById("supportWidgetForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    await sendSupportWidgetMessage();
  });

  document.getElementById("supportWidgetInput")?.addEventListener("keydown", async (event) => {
    if (event.key !== "Enter" || event.shiftKey) {
      return;
    }

    event.preventDefault();
    await sendSupportWidgetMessage();
  });
}

function bindAuthStorageSync() {
  if (runtime.storageSyncBound) {
    return;
  }

  runtime.storageSyncBound = true;
  window.addEventListener("storage", handleAuthStorageChange);
}

function handleAuthStorageChange(event) {
  if (!event || (event.key !== TOKEN_KEY && event.key !== USER_KEY)) {
    return;
  }

  const nextToken = localStorage.getItem(TOKEN_KEY) || "";
  let nextUser = null;
  try {
    const rawUser = localStorage.getItem(USER_KEY);
    nextUser = rawUser ? JSON.parse(rawUser) : null;
  } catch (error) {
    nextUser = null;
  }

  const currentSnapshot = JSON.stringify({ token: state.token, user: state.user });
  const nextSnapshot = JSON.stringify({ token: nextToken, user: nextUser });
  if (currentSnapshot === nextSnapshot) {
    return;
  }

  if (!nextToken || !nextUser) {
    clearSession({ persistStorage: false });
    return;
  }

  setSession(nextToken, nextUser, { persistToken: false, persistUser: false });
}

function bindImageFallbacks() {
  document.addEventListener(
    "error",
    (event) => {
      const target = event.target;
      if (!(target instanceof HTMLImageElement)) {
        return;
      }

      if (target.dataset.fallbackApplied === "true") {
        return;
      }

      target.dataset.fallbackApplied = "true";
      const label = target.dataset.fallbackLabel || target.alt || "Travel Glow";
      target.src = buildFallbackImage(label);
    },
    true
  );
}

function openAuthModal(mode) {
  modalState.authMode = mode;
  setFormMessage("authFormMessage", "");
  applyAuthModeUi();
  openModal("authModal");
}

function applyAuthModeUi() {
  const title = document.getElementById("authTitle");
  const subtitle = document.getElementById("authSubtitle");
  const submit = document.getElementById("authSubmitBtn");
  const switchBtn = document.getElementById("switchAuthBtn");
  const nameField = document.getElementById("authNameField");
  const password = document.getElementById("authPassword");

  if (!title || !submit || !switchBtn || !nameField || !subtitle || !password) {
    return;
  }

  const isRegister = modalState.authMode === "register";
  title.textContent = isRegister ? t("auth.titleRegister") : t("auth.titleLogin");
  subtitle.textContent = isRegister ? t("auth.subtitleRegister") : t("auth.subtitleLogin");
  submit.textContent = isRegister ? t("auth.submitRegister") : t("auth.submitLogin");
  switchBtn.textContent = isRegister ? t("auth.switchToLogin") : t("auth.switchToRegister");
  nameField.classList.toggle("hidden", !isRegister);
  password.setAttribute("autocomplete", isRegister ? "new-password" : "current-password");
}

function refreshConfirmModalCopy() {
  const title = document.getElementById("confirmTitle");
  const desc = document.getElementById("confirmDescription");
  const cancel = document.getElementById("confirmCancelBtn");
  const approve = document.getElementById("confirmApproveBtn");
  if (title) {
    title.textContent = t("confirm.title");
  }
  if (desc) {
    desc.textContent = t("confirm.description");
  }
  if (cancel) {
    cancel.textContent = t("confirm.cancel");
  }
  if (approve && !approve.dataset.originalLabel) {
    approve.textContent = t("confirm.confirm");
  }
}

function refreshSupportWidgetCopy() {
  const fabLabel = document.getElementById("supportFabLabel");
  const eyebrow = document.getElementById("supportWidgetEyebrow");
  const closeBtn = document.getElementById("supportWidgetCloseBtn");
  const subtitle = document.getElementById("supportWidgetSubtitle");
  const input = document.getElementById("supportWidgetInput");
  const sendBtn = document.getElementById("supportWidgetSendBtn");

  if (fabLabel) {
    fabLabel.textContent = t("chat.guest.open");
  }
  if (eyebrow) {
    eyebrow.textContent = t("chat.guest.open");
  }
  if (closeBtn) {
    closeBtn.setAttribute("aria-label", t("chat.guest.close"));
  }
  if (subtitle && !runtime.support.conversationId) {
    subtitle.textContent = t("chat.guest.subtitle");
  }
  if (input) {
    input.placeholder = t("chat.guest.placeholder");
    input.setAttribute("aria-label", t("chat.guest.placeholder"));
  }
  if (sendBtn && !sendBtn.dataset.originalLabel) {
    sendBtn.textContent = t("chat.guest.send");
  }
}

async function submitAuth(event) {
  event.preventDefault();
  const submitButton = document.getElementById("authSubmitBtn");
  const isRegister = modalState.authMode === "register";
  const name = document.getElementById("authName")?.value.trim() || "";
  const email = document.getElementById("authEmail")?.value.trim() || "";
  const password = document.getElementById("authPassword")?.value || "";

  if (isRegister && !name) {
    setFormMessage("authFormMessage", "Please add your name before creating an account.", "error");
    document.getElementById("authName")?.focus();
    return;
  }

  if (!email || !password) {
    setFormMessage("authFormMessage", "Please complete every required field.", "error");
    return;
  }

  try {
    setButtonBusy(submitButton, true, isRegister ? "Creating account..." : "Signing in...");
    setFormMessage("authFormMessage", "");

    const endpoint = isRegister ? "/auth/register" : "/auth/login";
    const data = await apiFetch(endpoint, {
      method: "POST",
      body: {
        name,
        email,
        password
      }
    });

    setSession(data.token, data.user);
    document.getElementById("authForm")?.reset();
    closeModal("authModal");
    showToast(isRegister ? t("toast.registerSuccess") : t("toast.loginSuccess"), "success");
  } catch (error) {
    setFormMessage("authFormMessage", error.message, "error");
  } finally {
    setButtonBusy(submitButton, false);
  }
}

async function refreshCurrentUser() {
  try {
    const data = await apiFetch("/auth/me", { auth: true });
    setSession(state.token, data.user, { persistToken: false });
  } catch (error) {
    clearSession();
  }
}

function setSession(token, user, options = {}) {
  const { persistToken = true, persistUser = true } = options;
  const previousSnapshot = JSON.stringify({ token: state.token, user: state.user });
  const nextSnapshot = JSON.stringify({ token, user });

  state.token = token;
  state.user = user;

  if (persistToken) {
    localStorage.setItem(TOKEN_KEY, token);
  }
  if (persistUser) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  syncAuthUI();
  if (previousSnapshot !== nextSnapshot) {
    notifyAuthChange();
  }
}

function clearSession(options = {}) {
  const { persistStorage = true } = options;
  const hadSession = Boolean(state.token || state.user);
  state.token = "";
  state.user = null;
  if (persistStorage) {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }
  syncAuthUI();
  if (hadSession) {
    notifyAuthChange();
  }
}

function handleAuthFailure() {
  if (!state.token && !state.user) {
    return;
  }
  clearSession();
}

function logout() {
  clearSession();
  showToast(t("toast.signedOut"), "info");
}

function syncAuthUI() {
  const loggedIn = Boolean(state.token && state.user);
  const isAdmin = loggedIn && state.user.role === "admin";

  document.getElementById("loginBtn")?.classList.toggle("hidden", loggedIn);
  document.getElementById("registerBtn")?.classList.toggle("hidden", loggedIn);
  document.getElementById("myAccountBtn")?.classList.toggle("hidden", !loggedIn);
  document.getElementById("logoutBtn")?.classList.toggle("hidden", !loggedIn);
  document.querySelector('[data-nav-key="admin"]')?.classList.toggle("hidden", !isAdmin);

  if (loggedIn) {
    const accountButton = document.getElementById("myAccountBtn");
    if (accountButton) {
      accountButton.textContent = t("header.account");
    }
  }

  syncSupportWidgetVisibility();
  syncNotificationCenterVisibility();
}

function syncSupportWidgetVisibility() {
  const widget = document.getElementById("supportWidget");
  if (!widget) {
    return;
  }

  const isGuest = Boolean(state.user && state.token && state.user.role !== "admin");
  widget.classList.toggle("hidden", !isGuest);

  if (!isGuest) {
    stopSupportPolling();
    runtime.support.conversationId = "";
    runtime.support.lastInboundMessageId = "";
    runtime.support.intentApplied = false;
    toggleSupportPopup(false);
    return;
  }

  startSupportPolling();
  maybeApplySupportIntent();
}

function maybeApplySupportIntent() {
  if (runtime.support.intentApplied || runtime.support.opened) {
    return;
  }

  const params = getQueryParams();
  const supportIntent = String(params.get("support") || "").toLowerCase();
  if (!["1", "true", "yes"].includes(supportIntent)) {
    return;
  }

  runtime.support.intentApplied = true;
  toggleSupportPopup(true);
  void loadSupportWidgetMessages({ allowConversationBootstrap: true });
  updateQueryParams({ support: null }, { replace: true });
}

function toggleSupportPopup(opened) {
  const popup = document.getElementById("supportChatPop");
  const fab = document.getElementById("supportFabBtn");
  if (!popup || !fab) {
    return;
  }

  runtime.support.opened = Boolean(opened);
  popup.classList.toggle("hidden", !runtime.support.opened);
  fab.setAttribute("aria-expanded", String(runtime.support.opened));

  if (runtime.support.opened) {
    document.getElementById("supportWidgetInput")?.focus();
  }
}

function startSupportPolling() {
  if (runtime.support.pollTimer) {
    return;
  }

  runtime.support.pollTimer = window.setInterval(() => {
    const shouldPollUnread =
      runtime.support.opened || (Boolean(runtime.support.conversationId) && Boolean(getAppSettings().chat?.autoOpenUnread));
    if (!shouldPollUnread) {
      return;
    }

    void loadSupportWidgetMessages({
      silent: true,
      allowConversationBootstrap: runtime.support.opened
    });
  }, SUPPORT_POLL_MS);
}

function stopSupportPolling() {
  if (!runtime.support.pollTimer) {
    return;
  }
  window.clearInterval(runtime.support.pollTimer);
  runtime.support.pollTimer = null;
}

async function loadSupportWidgetMessages({ silent = false, allowConversationBootstrap = false } = {}) {
  if (!state.user || state.user.role === "admin" || !state.token) {
    return;
  }

  if (!allowConversationBootstrap && !runtime.support.conversationId) {
    return;
  }

  const container = document.getElementById("supportWidgetMessages");
  const titleNode = document.getElementById("supportWidgetTitle");
  const subtitleNode = document.getElementById("supportWidgetSubtitle");
  if (!container || !titleNode || !subtitleNode) {
    return;
  }

  if (!silent && runtime.support.opened) {
    renderSkeleton(container, "list", 2);
  }

  try {
    const data = await apiFetch("/chat/support", { auth: true });
    runtime.support.conversationId = readEntityId(data.conversation);
    const partner = data.partner || {};
    const messages = Array.isArray(data.messages) ? data.messages : [];

    titleNode.textContent = partner.name || t("chat.guest.title");
    subtitleNode.textContent = partner.email || t("chat.guest.subtitle");

    renderSupportWidgetMessages(messages);
    autoOpenSupportForUnread(messages);
  } catch (error) {
    runtime.support.conversationId = "";
    container.innerHTML = renderEmptyState(t("chat.guest.loginTitle"), error.message || t("chat.guest.loginDescription"));
  }
}

function autoOpenSupportForUnread(messages) {
  const settings = getAppSettings();
  if (!settings.chat?.autoOpenUnread || runtime.support.opened) {
    return;
  }

  const currentUserId = readEntityId(state.user);
  const inboundMessages = messages.filter((message) => readEntityId(message?.recipient) === currentUserId);
  const latestInbound = inboundMessages.at(-1);
  const latestInboundId = readEntityId(latestInbound);
  if (!latestInboundId) {
    return;
  }

  if (runtime.support.lastInboundMessageId && runtime.support.lastInboundMessageId !== latestInboundId) {
    toggleSupportPopup(true);
  }

  runtime.support.lastInboundMessageId = latestInboundId;
}

function renderSupportWidgetMessages(messages) {
  const container = document.getElementById("supportWidgetMessages");
  if (!container) {
    return;
  }

  if (!Array.isArray(messages) || !messages.length) {
    container.innerHTML = renderEmptyState(t("chat.guest.emptyTitle"), t("chat.guest.emptyDescription"));
    return;
  }

  const currentUserId = readEntityId(state.user);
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

async function sendSupportWidgetMessage() {
  if (!ensureLoggedIn(t("toast.loginRequired"))) {
    return;
  }

  if (!runtime.support.conversationId) {
    await loadSupportWidgetMessages({ allowConversationBootstrap: true });
    if (!runtime.support.conversationId) {
      return;
    }
  }

  const input = document.getElementById("supportWidgetInput");
  const sendButton = document.getElementById("supportWidgetSendBtn");
  const text = String(input?.value || "").trim();

  if (!text) {
    return;
  }

  try {
    setButtonBusy(sendButton, true, t("chat.guest.sending"));
    await apiFetch(`/chat/threads/${runtime.support.conversationId}/messages`, {
      method: "POST",
      auth: true,
      body: { text }
    });
    input.value = "";
    await loadSupportWidgetMessages({ silent: true });
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    setButtonBusy(sendButton, false, t("chat.guest.send"));
  }
}

function syncNotificationCenterVisibility() {
  const center = document.getElementById("notificationCenter");
  if (!center) {
    return;
  }

  const canUseNotifications = Boolean(state.user && state.token);
  center.classList.toggle("hidden", !canUseNotifications);

  if (!canUseNotifications) {
    runtime.notifications.items = [];
    runtime.notifications.unreadCount = 0;
    runtime.notifications.hydrated = false;
    stopNotificationPolling();
    toggleNotificationPanel(false);
    updateNotificationBadge();
    return;
  }

  startNotificationPolling();
  toggleNotificationPanel(runtime.notifications.opened);
  updateNotificationBadge();
  if (runtime.notifications.opened && runtime.notifications.hydrated) {
    renderNotificationsList();
  }
  void refreshNotificationUnreadCount();
}

function startNotificationPolling() {
  stopNotificationPolling();
  const settings = getAppSettings();
  if (!settings.notifications?.push) {
    return;
  }

  runtime.notifications.pollTimer = window.setInterval(() => {
    void refreshNotificationUnreadCount({ refreshOpenPanel: true });
  }, NOTIFICATION_POLL_MS);
}

function stopNotificationPolling() {
  if (!runtime.notifications.pollTimer) {
    return;
  }
  window.clearInterval(runtime.notifications.pollTimer);
  runtime.notifications.pollTimer = null;
}

function toggleNotificationPanel(opened) {
  runtime.notifications.opened = Boolean(opened);
  const panel = document.getElementById("notificationPanel");
  const trigger = document.getElementById("notificationBellBtn");

  panel?.classList.toggle("hidden", !runtime.notifications.opened);
  trigger?.setAttribute("aria-expanded", String(runtime.notifications.opened));
}

function normalizeNotification(payload) {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const id = readEntityId(payload);
  if (!id) {
    return null;
  }

  const metadata = payload.metadata && typeof payload.metadata === "object" ? payload.metadata : {};

  return {
    id,
    title: String(payload.title || payload.subject || t("notifications.defaultTitle")),
    message: String(payload.message || payload.body || payload.content || ""),
    createdAt: payload.createdAt || payload.updatedAt || null,
    read: Boolean(payload.read || payload.isRead),
    href: String(payload.href || payload.url || payload.link || ""),
    category: String(payload.category || ""),
    type: String(payload.type || ""),
    metadata
  };
}

function readNotificationList(data) {
  const rawList = Array.isArray(data?.notifications)
    ? data.notifications
    : Array.isArray(data?.items)
      ? data.items
      : Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data)
          ? data
          : [];

  return rawList.map(normalizeNotification).filter(Boolean);
}

function readUnreadCount(data) {
  const count = Number(data?.count ?? data?.unreadCount ?? data?.data?.count ?? 0);
  return Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
}

async function refreshNotificationUnreadCount(options = {}) {
  const { refreshOpenPanel = false } = options;
  if (!state.user || !state.token) {
    return;
  }

  try {
    const previousUnreadCount = runtime.notifications.unreadCount;
    const data = await apiFetch("/notifications/unread-count", { auth: true });
    runtime.notifications.unreadCount = readUnreadCount(data);
    updateNotificationBadge();
    if (
      runtime.notifications.opened &&
      (refreshOpenPanel ||
        !runtime.notifications.hydrated ||
        runtime.notifications.unreadCount !== previousUnreadCount)
    ) {
      await loadNotifications({ silent: true });
    }
  } catch (error) {
    updateNotificationBadge();
  }
}

async function loadNotifications(options = {}) {
  const { silent = false } = options;
  const list = document.getElementById("notificationList");
  if (!list || !state.user || !state.token) {
    return;
  }

  if (!silent) {
    renderSkeleton(list, "list", 2);
  }

  try {
    const data = await apiFetch("/notifications", { auth: true });
    runtime.notifications.items = readNotificationList(data);
    runtime.notifications.hydrated = true;
    renderNotificationsList();
  } catch (error) {
    runtime.notifications.hydrated = false;
    list.innerHTML = renderEmptyState(t("notifications.emptyTitle"), t("notifications.emptyDescription"));
  }
}

function renderNotificationsList() {
  const list = document.getElementById("notificationList");
  const markAllButton = document.getElementById("notificationMarkAllBtn");
  if (!list) {
    return;
  }

  if (!runtime.notifications.items.length) {
    list.innerHTML = renderEmptyState(t("notifications.emptyTitle"), t("notifications.emptyDescription"));
    if (markAllButton) {
      markAllButton.disabled = true;
    }
    return;
  }

  if (markAllButton) {
    markAllButton.disabled = runtime.notifications.items.every((item) => item.read);
  }

  list.innerHTML = runtime.notifications.items
    .map((item) => {
      const datetime = item.createdAt ? formatDateTime(item.createdAt) : t("notifications.justNow");
      return `
        <article class="notification-item ${item.read ? "is-read" : "is-unread"}" data-notification-id="${escapeHtml(item.id)}">
          <div class="notification-item-main">
            <h4>${escapeHtml(item.title)}</h4>
            <p>${escapeHtml(item.message)}</p>
          </div>
          <div class="notification-item-meta">
            <time datetime="${escapeHtml(String(item.createdAt || ""))}">${escapeHtml(datetime)}</time>
            ${!item.read ? `<span class="pill">${escapeHtml(t("notifications.unread"))}</span>` : ""}
          </div>
        </article>
      `;
    })
    .join("");
}

function updateNotificationBadge() {
  const badge = document.getElementById("notificationUnreadBadge");
  const bell = document.getElementById("notificationBellBtn");
  if (!badge || !bell) {
    return;
  }

  const count = runtime.notifications.unreadCount;
  badge.textContent = count > 99 ? "99+" : String(count);
  badge.classList.toggle("hidden", count <= 0);
  bell.classList.toggle("has-unread", count > 0);
}

async function handleNotificationListClick(event) {
  const target = event.target.closest("[data-notification-id]");
  if (!target) {
    return;
  }

  const id = target.getAttribute("data-notification-id");
  if (!id) {
    return;
  }

  const current = runtime.notifications.items.find((item) => item.id === id);
  if (!current?.read) {
    try {
      await apiFetch(`/notifications/${id}/read`, {
        method: "PATCH",
        auth: true
      });
      runtime.notifications.items = runtime.notifications.items.map((item) =>
        item.id === id
          ? {
              ...item,
              read: true
            }
          : item
      );
      runtime.notifications.unreadCount = Math.max(0, runtime.notifications.unreadCount - 1);
      updateNotificationBadge();
      renderNotificationsList();
    } catch (error) {
      showToast(error.message || t("notifications.markReadFailed"), "error");
      return;
    }
  }

  if (current?.href) {
    window.location.assign(buildNotificationTargetHref(current));
    return;
  }

  const nextHref = buildNotificationTargetHref(current);
  if (nextHref) {
    window.location.assign(nextHref);
  }
}

function buildNotificationTargetHref(item) {
  if (!item) {
    return "";
  }

  const role = String(state.user?.role || "");
  const metadata = item.metadata && typeof item.metadata === "object" ? item.metadata : {};
  const conversationId = readEntityId(metadata.conversationId || metadata.threadId);
  const isChatNotification =
    String(item.category || "").toLowerCase() === "chat" || String(item.type || "").toLowerCase().startsWith("chat.");

  const rawHref = String(item.href || "").trim();
  const fallbackPath = role === "admin" ? "/admin" : "/dashboard";

  if (!isChatNotification) {
    return rawHref;
  }

  let target;
  try {
    target = new URL(rawHref || fallbackPath, window.location.origin);
  } catch (error) {
    target = new URL(fallbackPath, window.location.origin);
  }

  if (isChatNotification) {
    if (target.pathname === "/admin" && role === "admin") {
      target.searchParams.set("tab", "chat");
      if (conversationId) {
        target.searchParams.set("conversationId", conversationId);
      }
      target.hash = "chat";
    } else {
      target.pathname = "/dashboard";
      if (role === "admin") {
        target.searchParams.set("adminMessenger", "1");
        if (conversationId) {
          target.searchParams.set("conversationId", conversationId);
        }
        target.hash = "chat";
      } else {
        target.searchParams.set("support", "1");
        target.hash = "support";
      }
    }
  }

  return `${target.pathname}${target.search}${target.hash}`;
}

async function markAllNotificationsAsRead() {
  const button = document.getElementById("notificationMarkAllBtn");
  if (!button || !state.user || !state.token) {
    return;
  }

  try {
    setButtonBusy(button, true, t("notifications.markingAll"));
    await apiFetch("/notifications/read-all", {
      method: "PATCH",
      auth: true
    });
    runtime.notifications.items = runtime.notifications.items.map((item) => ({ ...item, read: true }));
    runtime.notifications.unreadCount = 0;
    updateNotificationBadge();
    renderNotificationsList();
  } catch (error) {
    showToast(error.message || t("notifications.markAllFailed"), "error");
  } finally {
    setButtonBusy(button, false);
  }
}

function notifyAuthChange() {
  authListeners.forEach((listener) => {
    try {
      listener(getAuthState());
    } catch (error) {
      console.error(error);
    }
  });
}

function syncBodyScrollLock() {
  const hasOpenModal = document.querySelector(".modal:not(.hidden)");
  document.body.classList.toggle("shell-no-scroll", Boolean(hasOpenModal));
}

function buildFallbackImage(label) {
  const safeLabel = escapeHtml(String(label).slice(0, 36));
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800" role="img" aria-label="${safeLabel}">
      <defs>
        <linearGradient id="travelGlowGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#153847" />
          <stop offset="100%" stop-color="#1f6b6d" />
        </linearGradient>
      </defs>
      <rect width="1200" height="800" fill="url(#travelGlowGradient)" rx="32" />
      <circle cx="910" cy="168" r="108" fill="rgba(255,255,255,0.12)" />
      <circle cx="260" cy="640" r="160" fill="rgba(212,156,82,0.18)" />
      <text x="96" y="362" fill="#fff" font-size="80" font-family="Georgia, serif" font-weight="700">${safeLabel}</text>
      <text x="96" y="438" fill="rgba(255,255,255,0.76)" font-size="28" font-family="Arial, sans-serif">
        Premium travel preview
      </text>
    </svg>
  `;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}
