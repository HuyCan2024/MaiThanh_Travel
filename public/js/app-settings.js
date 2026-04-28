const SETTINGS_KEY = "travel_app_settings_v1";

const DEFAULT_SETTINGS = {
  language: "en",
  currency: "USD",
  dateStyle: "medium",
  timeStyle: "short",
  reducedMotion: false,
  compactMode: false,
  largeText: false,
  highContrast: false,
  notifications: {
    email: true,
    push: true,
    bookingReminder: true,
    promotion: false
  },
  privacy: {
    profileVisibility: "public",
    allowLocationHints: true,
    showOnlineStatus: true
  },
  chat: {
    playSound: true,
    autoOpenUnread: false
  }
};

const listeners = new Set();

const isObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);

const deepClone = (value) => {
  if (Array.isArray(value)) {
    return value.map((item) => deepClone(item));
  }
  if (isObject(value)) {
    return Object.fromEntries(Object.entries(value).map(([key, nested]) => [key, deepClone(nested)]));
  }
  return value;
};

const deepMerge = (base, patch) => {
  if (!isObject(base) || !isObject(patch)) {
    return deepClone(patch);
  }

  const next = deepClone(base);
  Object.entries(patch).forEach(([key, value]) => {
    if (isObject(value) && isObject(next[key])) {
      next[key] = deepMerge(next[key], value);
      return;
    }
    next[key] = deepClone(value);
  });
  return next;
};

const normalizeLanguage = (value) => {
  const raw = String(value || "").trim().toLowerCase();
  return raw.startsWith("vi") ? "vi" : "en";
};

const normalizeCurrency = (value) => {
  const code = String(value || "").trim().toUpperCase();
  if (!code) {
    return DEFAULT_SETTINGS.currency;
  }

  try {
    new Intl.NumberFormat("en-US", { style: "currency", currency: code }).format(1);
    return code;
  } catch (error) {
    return DEFAULT_SETTINGS.currency;
  }
};

const normalizeDateStyle = (value) => {
  const allowed = new Set(["short", "medium", "long"]);
  return allowed.has(value) ? value : DEFAULT_SETTINGS.dateStyle;
};

const normalizeTimeStyle = (value) => {
  const allowed = new Set(["short", "medium"]);
  return allowed.has(value) ? value : DEFAULT_SETTINGS.timeStyle;
};

const normalizeProfileVisibility = (value) => {
  const allowed = new Set(["public", "community", "private"]);
  return allowed.has(value) ? value : DEFAULT_SETTINGS.privacy.profileVisibility;
};

const normalizeSettings = (input) => {
  const merged = deepMerge(DEFAULT_SETTINGS, isObject(input) ? input : {});
  return {
    ...merged,
    language: normalizeLanguage(merged.language),
    currency: normalizeCurrency(merged.currency),
    dateStyle: normalizeDateStyle(merged.dateStyle),
    timeStyle: normalizeTimeStyle(merged.timeStyle),
    reducedMotion: Boolean(merged.reducedMotion),
    compactMode: Boolean(merged.compactMode),
    largeText: Boolean(merged.largeText),
    highContrast: Boolean(merged.highContrast),
    notifications: {
      email: Boolean(merged.notifications?.email),
      push: Boolean(merged.notifications?.push),
      bookingReminder: Boolean(merged.notifications?.bookingReminder),
      promotion: Boolean(merged.notifications?.promotion)
    },
    privacy: {
      profileVisibility: normalizeProfileVisibility(merged.privacy?.profileVisibility),
      allowLocationHints: Boolean(merged.privacy?.allowLocationHints),
      showOnlineStatus: Boolean(merged.privacy?.showOnlineStatus)
    },
    chat: {
      playSound: Boolean(merged.chat?.playSound),
      autoOpenUnread: Boolean(merged.chat?.autoOpenUnread)
    }
  };
};

let cache = null;

const notify = () => {
  const snapshot = getAppSettings();
  listeners.forEach((listener) => {
    try {
      listener(snapshot);
    } catch (error) {
      console.error(error);
    }
  });
};

const save = (settings) => {
  cache = normalizeSettings(settings);
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(cache));
  notify();
  return getAppSettings();
};

export function getDefaultSettings() {
  return deepClone(DEFAULT_SETTINGS);
}

export function getAppSettings() {
  if (cache) {
    return deepClone(cache);
  }

  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    cache = normalizeSettings(raw ? JSON.parse(raw) : {});
  } catch (error) {
    cache = deepClone(DEFAULT_SETTINGS);
  }

  return deepClone(cache);
}

export function updateAppSettings(patch) {
  const current = getAppSettings();
  const merged = deepMerge(current, patch || {});
  return save(merged);
}

export function replaceAppSettings(next) {
  return save(next || {});
}

export function resetAppSettings() {
  localStorage.removeItem(SETTINGS_KEY);
  cache = deepClone(DEFAULT_SETTINGS);
  notify();
  return getAppSettings();
}

export function onAppSettingsChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function applySettingsToDocument(settings = getAppSettings()) {
  const body = document.body;
  if (!body) {
    return;
  }

  body.classList.toggle("ui-reduced-motion", Boolean(settings.reducedMotion));
  body.classList.toggle("ui-compact", Boolean(settings.compactMode));
  body.classList.toggle("ui-large-text", Boolean(settings.largeText));
  body.classList.toggle("ui-high-contrast", Boolean(settings.highContrast));
  document.documentElement.lang = settings.language || "en";
}

export function getCurrentLanguage() {
  return getAppSettings().language;
}

export function getCurrentCurrency() {
  return getAppSettings().currency;
}

export function getCurrentDateStyle() {
  return getAppSettings().dateStyle;
}

export function getCurrentTimeStyle() {
  return getAppSettings().timeStyle;
}
