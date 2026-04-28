import { initPage, setFormMessage, showToast } from "/js/common.js";
import {
  applySettingsToDocument,
  getAppSettings,
  onAppSettingsChange,
  resetAppSettings,
  updateAppSettings
} from "/js/app-settings.js";
import { applyI18n, t } from "/js/i18n.js";

let unsubscribeSettings = null;

document.addEventListener("DOMContentLoaded", async () => {
  await initPage("settings");
  bindEvents();
  hydrateForm(getAppSettings());
  refreshCopy();

  unsubscribeSettings = onAppSettingsChange((settings) => {
    applySettingsToDocument(settings);
    refreshCopy();
  });

  window.addEventListener("beforeunload", () => {
    unsubscribeSettings?.();
  });
});

function bindEvents() {
  document.getElementById("settingsForm")?.addEventListener("submit", handleSaveSettings);
  document.getElementById("resetSettingsBtn")?.addEventListener("click", handleResetSettings);
}

function refreshCopy() {
  document.title = t("settings.metaTitle");
  applyI18n(document);
}

function hydrateForm(settings) {
  const form = document.getElementById("settingsForm");
  if (!form) {
    return;
  }

  getSelect(form, "language").value = settings.language;
  getSelect(form, "currency").value = settings.currency;
  getSelect(form, "dateStyle").value = settings.dateStyle;
  getSelect(form, "timeStyle").value = settings.timeStyle;

  getCheckbox(form, "compactMode").checked = Boolean(settings.compactMode);
  getCheckbox(form, "largeText").checked = Boolean(settings.largeText);
  getCheckbox(form, "highContrast").checked = Boolean(settings.highContrast);
  getCheckbox(form, "reducedMotion").checked = Boolean(settings.reducedMotion);

  getCheckbox(form, "notifyEmail").checked = Boolean(settings.notifications?.email);
  getCheckbox(form, "notifyPush").checked = Boolean(settings.notifications?.push);
  getCheckbox(form, "notifyBookingReminder").checked = Boolean(settings.notifications?.bookingReminder);
  getCheckbox(form, "notifyPromotion").checked = Boolean(settings.notifications?.promotion);

  getSelect(form, "profileVisibility").value = settings.privacy?.profileVisibility || "public";
  getCheckbox(form, "allowLocationHints").checked = Boolean(settings.privacy?.allowLocationHints);
  getCheckbox(form, "showOnlineStatus").checked = Boolean(settings.privacy?.showOnlineStatus);

  getCheckbox(form, "chatPlaySound").checked = Boolean(settings.chat?.playSound);
  getCheckbox(form, "chatAutoOpenUnread").checked = Boolean(settings.chat?.autoOpenUnread);
}

async function handleSaveSettings(event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (!(form instanceof HTMLFormElement)) {
    return;
  }

  const payload = {
    language: getSelect(form, "language").value,
    currency: getSelect(form, "currency").value,
    dateStyle: getSelect(form, "dateStyle").value,
    timeStyle: getSelect(form, "timeStyle").value,
    compactMode: getCheckbox(form, "compactMode").checked,
    largeText: getCheckbox(form, "largeText").checked,
    highContrast: getCheckbox(form, "highContrast").checked,
    reducedMotion: getCheckbox(form, "reducedMotion").checked,
    notifications: {
      email: getCheckbox(form, "notifyEmail").checked,
      push: getCheckbox(form, "notifyPush").checked,
      bookingReminder: getCheckbox(form, "notifyBookingReminder").checked,
      promotion: getCheckbox(form, "notifyPromotion").checked
    },
    privacy: {
      profileVisibility: getSelect(form, "profileVisibility").value,
      allowLocationHints: getCheckbox(form, "allowLocationHints").checked,
      showOnlineStatus: getCheckbox(form, "showOnlineStatus").checked
    },
    chat: {
      playSound: getCheckbox(form, "chatPlaySound").checked,
      autoOpenUnread: getCheckbox(form, "chatAutoOpenUnread").checked
    }
  };

  const settings = updateAppSettings(payload);
  hydrateForm(settings);
  applySettingsToDocument(settings);
  refreshCopy();
  setFormMessage("settingsFormMessage", t("settings.saved"), "success");
  showToast(t("settings.saved"), "success");
}

async function handleResetSettings() {
  const settings = resetAppSettings();
  hydrateForm(settings);
  applySettingsToDocument(settings);
  refreshCopy();
  setFormMessage("settingsFormMessage", t("settings.reset"), "success");
  showToast(t("settings.reset"), "info");
}

function getSelect(form, name) {
  return form.querySelector(`[name="${name}"]`);
}

function getCheckbox(form, name) {
  return form.querySelector(`[name="${name}"]`);
}
