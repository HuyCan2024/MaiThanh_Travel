import { getCurrentLanguage } from "/js/app-settings.js";

const dictionary = {
  en: {
    "nav.home": "Home",
    "nav.tours": "Tours",
    "nav.community": "Community",
    "nav.blogs": "Stories",
    "nav.dashboard": "Account",
    "nav.admin": "Admin",
    "nav.settings": "Settings",
    "header.brandTagline": "Curated trips & trusted stories",
    "header.login": "Sign in",
    "header.register": "Create account",
    "header.account": "Account",
    "header.logout": "Sign out",
    "notifications.openLabel": "Open notifications",
    "notifications.eyebrow": "Notification center",
    "notifications.title": "Notifications",
    "notifications.markAll": "Mark all read",
    "notifications.markingAll": "Updating...",
    "notifications.viewAll": "View all notifications",
    "notifications.emptyTitle": "No notifications yet.",
    "notifications.emptyDescription": "You are all caught up. New updates will appear here.",
    "notifications.defaultTitle": "New update",
    "notifications.justNow": "Just now",
    "notifications.unread": "Unread",
    "notifications.markReadFailed": "Could not mark this notification as read.",
    "notifications.markAllFailed": "Could not mark all notifications as read.",
    "auth.memberAccess": "Member access",
    "auth.titleLogin": "Welcome back",
    "auth.titleRegister": "Create your account",
    "auth.subtitleLogin": "Sign in to manage bookings, save posts, and access your dashboard.",
    "auth.subtitleRegister": "Create an account to book departures, join the community, and manage your trip history.",
    "auth.nameLabel": "Full name",
    "auth.namePlaceholder": "A trusted travel name",
    "auth.emailLabel": "Email address",
    "auth.passwordLabel": "Password",
    "auth.passwordPlaceholder": "At least 6 characters",
    "auth.submitLogin": "Sign in",
    "auth.submitRegister": "Create account",
    "auth.switchToRegister": "Need an account? Create one",
    "auth.switchToLogin": "Already a member? Sign in",
    "confirm.title": "Confirm this action",
    "confirm.description": "This action cannot be undone.",
    "confirm.cancel": "Cancel",
    "confirm.confirm": "Confirm",
    "chat.guest.open": "Chat with admin",
    "chat.guest.title": "Admin support",
    "chat.guest.subtitle": "Reply time is usually within a few minutes.",
    "chat.guest.placeholder": "Write a message...",
    "chat.guest.emptyTitle": "No messages yet.",
    "chat.guest.emptyDescription": "Send your first message and admin will receive it instantly.",
    "chat.guest.loginTitle": "Sign in required",
    "chat.guest.loginDescription": "Please sign in with a guest account to chat with admin.",
    "chat.guest.sending": "Sending...",
    "chat.guest.send": "Send",
    "chat.guest.close": "Close chat",
    "chat.admin.toggle": "Messenger",
    "chat.admin.hide": "Hide messenger",
    "chat.admin.title": "Customer inbox",
    "chat.admin.subtitle": "Select a thread to reply.",
    "chat.admin.refresh": "Refresh inbox",
    "chat.admin.selectThread": "Select a customer",
    "chat.admin.openThreadHint": "Choose a thread from the left list.",
    "chat.admin.placeholder": "Type a reply...",
    "chat.admin.send": "Send",
    "chat.admin.emptyThreadsTitle": "No customer threads yet.",
    "chat.admin.emptyThreadsDescription": "Guest conversations will show up here as soon as they send a message.",
    "chat.admin.emptyMessagesTitle": "No messages in this thread yet.",
    "chat.admin.emptyMessagesDescription": "Write the first response to start the conversation.",
    "toast.loginRequired": "Please sign in to continue.",
    "toast.adminRequired": "Please sign in with an admin account.",
    "toast.signedOut": "You have signed out.",
    "toast.registerSuccess": "Account created successfully.",
    "toast.loginSuccess": "Signed in successfully.",
    "settings.metaTitle": "Travel Glow Settings | Preferences, privacy, and accessibility",
    "settings.eyebrow": "Control center",
    "settings.title": "Personalize your experience",
    "settings.copy": "Switch language, customize accessibility, and tune privacy plus notification behavior in one place.",
    "settings.cardTitle": "Preferences sync",
    "settings.cardCopy": "Your settings are saved instantly for this browser and reused across pages.",
    "settings.sectionGeneral": "General",
    "settings.sectionDisplay": "Display & Accessibility",
    "settings.sectionNotification": "Notifications",
    "settings.sectionPrivacy": "Privacy",
    "settings.sectionChat": "Chat",
    "settings.generalTitle": "Core preferences",
    "settings.generalCopy": "Set language, regional formatting, and currency for every page.",
    "settings.displayTitle": "Comfort options",
    "settings.displayCopy": "Adjust text, contrast, motion, and layout density for better readability.",
    "settings.notificationTitle": "How we keep you updated",
    "settings.notificationCopy": "Control the channels and message types you want to receive.",
    "settings.privacyTitle": "Visibility and trust",
    "settings.privacyCopy": "Choose what other travelers can see about your profile and activity.",
    "settings.chatTitle": "Messenger behavior",
    "settings.chatCopy": "Fine-tune message sounds and how unread conversations are surfaced.",
    "settings.language": "Language",
    "settings.language.en": "English",
    "settings.language.vi": "Vietnamese",
    "settings.currency": "Currency",
    "settings.dateStyle": "Date style",
    "settings.timeStyle": "Time style",
    "settings.display.compact": "Compact layout",
    "settings.display.largeText": "Larger text",
    "settings.display.highContrast": "High contrast mode",
    "settings.display.reducedMotion": "Reduce animations",
    "settings.notify.email": "Email updates",
    "settings.notify.push": "Browser push alerts",
    "settings.notify.pushHint": "When disabled, unread badges update only when you open notifications.",
    "settings.notify.bookingReminder": "Booking reminders",
    "settings.notify.promotion": "Promotions and offers",
    "settings.privacy.profileVisibility": "Profile visibility",
    "settings.privacy.public": "Public",
    "settings.privacy.community": "Community only",
    "settings.privacy.private": "Private",
    "settings.privacy.locationHints": "Allow location hints",
    "settings.privacy.onlineStatus": "Show online status",
    "settings.chat.playSound": "Play message sound",
    "settings.chat.autoOpen": "Auto-open unread chat panel",
    "settings.actions.save": "Save settings",
    "settings.actions.reset": "Reset to defaults",
    "settings.saved": "Settings saved successfully.",
    "settings.reset": "Settings reset to defaults."
  },
  vi: {
    "nav.home": "Trang chủ",
    "nav.tours": "Tour",
    "nav.community": "Cộng đồng",
    "nav.blogs": "Bài viết",
    "nav.dashboard": "Tài khoản",
    "nav.admin": "Quản trị",
    "nav.settings": "Cài đặt",
    "header.brandTagline": "Chuyến đi chọn lọc & câu chuyện đáng tin",
    "header.login": "Đăng nhập",
    "header.register": "Tạo tài khoản",
    "header.account": "Tài khoản",
    "header.logout": "Đăng xuất",
    "notifications.openLabel": "Mở thông báo",
    "notifications.eyebrow": "Trung tâm thông báo",
    "notifications.title": "Thông báo",
    "notifications.markAll": "Đánh dấu đã đọc tất cả",
    "notifications.markingAll": "Đang cập nhật...",
    "notifications.viewAll": "Xem tất cả thông báo",
    "notifications.emptyTitle": "Chưa có thông báo.",
    "notifications.emptyDescription": "Bạn đã cập nhật đầy đủ. Thông báo mới sẽ hiển thị tại đây.",
    "notifications.defaultTitle": "Cập nhật mới",
    "notifications.justNow": "Vừa xong",
    "notifications.unread": "Chưa đọc",
    "notifications.markReadFailed": "Không thể đánh dấu đã đọc thông báo này.",
    "notifications.markAllFailed": "Không thể đánh dấu đã đọc tất cả thông báo.",
    "auth.memberAccess": "Khu vực thành viên",
    "auth.titleLogin": "Chào mừng quay lại",
    "auth.titleRegister": "Tạo tài khoản mới",
    "auth.subtitleLogin": "Đăng nhập để quản lý booking, lưu bài viết và truy cập dashboard.",
    "auth.subtitleRegister": "Tạo tài khoản để đặt tour, tham gia cộng đồng và quản lý lịch sử chuyến đi.",
    "auth.nameLabel": "Họ và tên",
    "auth.namePlaceholder": "Tên hiển thị du lịch",
    "auth.emailLabel": "Email",
    "auth.passwordLabel": "Mật khẩu",
    "auth.passwordPlaceholder": "Ít nhất 6 ký tự",
    "auth.submitLogin": "Đăng nhập",
    "auth.submitRegister": "Tạo tài khoản",
    "auth.switchToRegister": "Chưa có tài khoản? Tạo ngay",
    "auth.switchToLogin": "Đã có tài khoản? Đăng nhập",
    "confirm.title": "Xác nhận thao tác",
    "confirm.description": "Thao tác này không thể hoàn tác.",
    "confirm.cancel": "Huỷ",
    "confirm.confirm": "Xác nhận",
    "chat.guest.open": "Chat với admin",
    "chat.guest.title": "Hỗ trợ admin",
    "chat.guest.subtitle": "Thường phản hồi trong vài phút.",
    "chat.guest.placeholder": "Nhập tin nhắn...",
    "chat.guest.emptyTitle": "Chưa có tin nhắn nào.",
    "chat.guest.emptyDescription": "Gửi tin đầu tiên để admin nhận ngay.",
    "chat.guest.loginTitle": "Cần đăng nhập",
    "chat.guest.loginDescription": "Vui lòng đăng nhập tài khoản guest để chat với admin.",
    "chat.guest.sending": "Đang gửi...",
    "chat.guest.send": "Gửi",
    "chat.guest.close": "Đóng chat",
    "chat.admin.toggle": "Messenger",
    "chat.admin.hide": "Ẩn messenger",
    "chat.admin.title": "Hộp thư khách hàng",
    "chat.admin.subtitle": "Chọn hội thoại để phản hồi.",
    "chat.admin.refresh": "Làm mới hộp thư",
    "chat.admin.selectThread": "Chọn khách hàng",
    "chat.admin.openThreadHint": "Chọn một hội thoại ở cột trái.",
    "chat.admin.placeholder": "Nhập phản hồi...",
    "chat.admin.send": "Gửi",
    "chat.admin.emptyThreadsTitle": "Chưa có hội thoại nào.",
    "chat.admin.emptyThreadsDescription": "Khi guest nhắn tin, hội thoại sẽ xuất hiện ở đây.",
    "chat.admin.emptyMessagesTitle": "Hội thoại này chưa có tin nhắn.",
    "chat.admin.emptyMessagesDescription": "Hãy gửi phản hồi đầu tiên để bắt đầu cuộc trò chuyện.",
    "toast.loginRequired": "Vui lòng đăng nhập để tiếp tục.",
    "toast.adminRequired": "Vui lòng đăng nhập bằng tài khoản admin.",
    "toast.signedOut": "Bạn đã đăng xuất.",
    "toast.registerSuccess": "Tạo tài khoản thành công.",
    "toast.loginSuccess": "Đăng nhập thành công.",
    "settings.metaTitle": "Cài đặt Travel Glow | Tùy chọn, quyền riêng tư và khả năng truy cập",
    "settings.eyebrow": "Trung tâm tuỳ chỉnh",
    "settings.title": "Cá nhân hoá trải nghiệm",
    "settings.copy": "Chuyển ngôn ngữ, tối ưu khả năng truy cập và tinh chỉnh quyền riêng tư cùng thông báo tại một nơi.",
    "settings.cardTitle": "Đồng bộ tuỳ chọn",
    "settings.cardCopy": "Cài đặt được lưu tự động trên trình duyệt hiện tại và áp dụng cho toàn bộ trang.",
    "settings.sectionGeneral": "Chung",
    "settings.sectionDisplay": "Hiển thị & Trợ năng",
    "settings.sectionNotification": "Thông báo",
    "settings.sectionPrivacy": "Quyền riêng tư",
    "settings.sectionChat": "Chat",
    "settings.generalTitle": "Tùy chọn cơ bản",
    "settings.generalCopy": "Đặt ngôn ngữ, tiền tệ và định dạng cho toàn bộ trang.",
    "settings.displayTitle": "Tùy chỉnh dễ đọc",
    "settings.displayCopy": "Điều chỉnh văn bản, tương phản, chuyển động và mật độ bố cục.",
    "settings.notificationTitle": "Cách nhận cập nhật",
    "settings.notificationCopy": "Lựa chọn kênh và loại thông báo phù hợp với bạn.",
    "settings.privacyTitle": "Hiển thị và riêng tư",
    "settings.privacyCopy": "Chọn nội dung người khác có thể thấy trên hồ sơ của bạn.",
    "settings.chatTitle": "Hành vi messenger",
    "settings.chatCopy": "Tinh chỉnh âm thanh và cách hiển thị tin nhắn chưa đọc.",
    "settings.language": "Ngôn ngữ",
    "settings.language.en": "Tiếng Anh",
    "settings.language.vi": "Tiếng Việt",
    "settings.currency": "Tiền tệ",
    "settings.dateStyle": "Định dạng ngày",
    "settings.timeStyle": "Định dạng giờ",
    "settings.display.compact": "Bố cục gọn",
    "settings.display.largeText": "Chữ lớn hơn",
    "settings.display.highContrast": "Tương phản cao",
    "settings.display.reducedMotion": "Giảm chuyển động",
    "settings.notify.email": "Thông báo email",
    "settings.notify.push": "Thông báo trình duyệt",
    "settings.notify.pushHint": "Nếu tắt, số thông báo chưa đọc chỉ cập nhật khi bạn mở trung tâm thông báo.",
    "settings.notify.bookingReminder": "Nhắc lịch booking",
    "settings.notify.promotion": "Khuyến mãi và ưu đãi",
    "settings.privacy.profileVisibility": "Hiển thị hồ sơ",
    "settings.privacy.public": "Công khai",
    "settings.privacy.community": "Chỉ cộng đồng",
    "settings.privacy.private": "Riêng tư",
    "settings.privacy.locationHints": "Cho phép gợi ý vị trí",
    "settings.privacy.onlineStatus": "Hiển thị trạng thái online",
    "settings.chat.playSound": "Phát âm thanh tin nhắn",
    "settings.chat.autoOpen": "Tự mở khung chat khi có tin chưa đọc",
    "settings.actions.save": "Lưu cài đặt",
    "settings.actions.reset": "Khôi phục mặc định",
    "settings.saved": "Đã lưu cài đặt thành công.",
    "settings.reset": "Đã khôi phục cài đặt mặc định."
  }
};

const resolveLanguage = () => {
  const language = getCurrentLanguage();
  return dictionary[language] ? language : "en";
};

const getTemplate = (key) => {
  const language = resolveLanguage();
  return dictionary[language]?.[key] ?? dictionary.en[key] ?? key;
};

export function t(key, replacements = null) {
  let text = String(getTemplate(key));

  if (!replacements || typeof replacements !== "object") {
    return text;
  }

  Object.entries(replacements).forEach(([name, value]) => {
    text = text.replaceAll(`{${name}}`, String(value ?? ""));
  });
  return text;
}

export function applyI18n(root = document) {
  const scope = root || document;

  scope.querySelectorAll("[data-i18n]").forEach((node) => {
    const key = node.getAttribute("data-i18n");
    if (!key) {
      return;
    }
    node.textContent = t(key);
  });

  scope.querySelectorAll("[data-i18n-placeholder]").forEach((node) => {
    const key = node.getAttribute("data-i18n-placeholder");
    if (!key) {
      return;
    }
    node.setAttribute("placeholder", t(key));
  });

  scope.querySelectorAll("[data-i18n-aria-label]").forEach((node) => {
    const key = node.getAttribute("data-i18n-aria-label");
    if (!key) {
      return;
    }
    node.setAttribute("aria-label", t(key));
  });

  scope.querySelectorAll("[data-i18n-title]").forEach((node) => {
    const key = node.getAttribute("data-i18n-title");
    if (!key) {
      return;
    }
    node.setAttribute("title", t(key));
  });
}
