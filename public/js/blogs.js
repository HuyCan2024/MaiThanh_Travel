import {
  apiFetch,
  closeModal,
  confirmAction,
  ensureAdmin,
  escapeHtml,
  fileToDataUrl,
  formatDateTime,
  getAuthState,
  getQueryParams,
  initPage,
  onAuthChange,
  openModal,
  renderEmptyState,
  renderSkeleton,
  setButtonBusy,
  setFormMessage,
  showToast,
  updateQueryParams
} from "/js/common.js";

const SITE_NAME = "Travel Glow";
const BLOGS_TITLE = "Travel Glow Stories | Destination guides and planning notes";
const BLOGS_DESCRIPTION =
  "Read destination guides, packing advice, and planning notes that support the booking decision and travel preparation.";
const BLOGS_CANONICAL = "/blogs";
const DEFAULT_SOCIAL_IMAGE = "/favicon.ico";
const ARTICLE_SECTION = "Destination stories";

let uploadedBlogImageData = "";
let blogsCache = [];

document.addEventListener("DOMContentLoaded", async () => {
  await initPage("blogs");
  restoreBlogsPageMetadata();
  bindEvents();
  syncBlogComposer();
  await loadBlogs();
  await openArticleFromUrl();

  onAuthChange(async () => {
    syncBlogComposer();
    await loadBlogs();
    await openArticleFromUrl();
  });
});

function bindEvents() {
  document.getElementById("refreshBlogsBtn")?.addEventListener("click", loadBlogs);

  document.getElementById("blogsGrid")?.addEventListener("click", async (event) => {
    const detailBtn = event.target.closest(".open-blog-btn");
    if (detailBtn) {
      const identifier = detailBtn.getAttribute("data-blog-identifier");
      await openDetail(identifier);
      return;
    }

    const deleteBtn = event.target.closest(".delete-blog-btn");
    if (deleteBtn) {
      await deleteBlog(deleteBtn.getAttribute("data-blog-id"));
    }
  });

  document.getElementById("blogImageFile")?.addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      uploadedBlogImageData = "";
      return;
    }

    try {
      uploadedBlogImageData = await fileToDataUrl(file);
      showToast("Cover image uploaded into the composer.", "success");
    } catch (error) {
      uploadedBlogImageData = "";
      showToast(error.message, "error");
    }
  });

  document.getElementById("blogForm")?.addEventListener("submit", submitBlog);

  document.querySelectorAll('[data-close-modal="blogDetailModal"]').forEach((button) => {
    button.addEventListener("click", clearArticleQuery);
  });

  document.getElementById("blogDetailModal")?.addEventListener("click", (event) => {
    if (event.target.id === "blogDetailModal") {
      clearArticleQuery();
    }
  });

  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      clearArticleQuery({ replaceOnly: true });
    }
  });

  window.addEventListener("popstate", async () => {
    const identifier = getQueryParams().get("article");
    if (!identifier) {
      restoreBlogsPageMetadata();
      closeModal("blogDetailModal");
      return;
    }
    await openDetail(identifier, { syncUrl: false });
  });
}

function syncBlogComposer() {
  const show = getAuthState().user?.role === "admin";
  document.getElementById("blogComposer")?.classList.toggle("hidden", !show);
}

async function loadBlogs() {
  const container = document.getElementById("blogsGrid");
  renderSkeleton(container, "card", 4);
  const isAdmin = getAuthState().user?.role === "admin";

  try {
    const data = await apiFetch("/blogs");
    blogsCache = data.blogs || [];

    if (!blogsCache.length) {
      container.innerHTML = renderEmptyState(
        "No destination stories are live yet.",
        "Publish the first editorial story from the admin composer to populate this desk."
      );
      return;
    }

    container.innerHTML = blogsCache
      .map(
        (blog) => `
          <article class="card story-card">
            <div class="story-image">
              <img
                src="${escapeHtml(blog.coverImage)}"
                alt="${escapeHtml(blog.title)}"
                width="960"
                height="640"
                loading="lazy"
              />
            </div>
            <div class="card-body">
              <div class="card-meta">
                <span>${escapeHtml(blog.location || "Travel guide")}</span>
                <span>${formatDateTime(blog.publishedAt)}</span>
              </div>
              <h3 class="card-title">${escapeHtml(blog.title)}</h3>
              <p class="card-desc">${escapeHtml(trimCopy(blog.excerpt, 150))}</p>
              <div class="chip-row">
                ${(blog.tags || []).slice(0, 4).map((tag) => `<span class="chip">#${escapeHtml(tag)}</span>`).join("")}
              </div>
              <div class="post-actions">
                <button
                  class="btn btn-primary open-blog-btn"
                  type="button"
                  data-blog-identifier="${escapeHtml(blog.slug || blog._id)}"
                >
                  Read story
                </button>
                ${
                  isAdmin
                    ? `<button class="btn btn-danger delete-blog-btn" type="button" data-blog-id="${blog._id}">Delete</button>`
                    : ""
                }
              </div>
            </div>
          </article>
        `
      )
      .join("");
  } catch (error) {
    container.innerHTML = renderEmptyState("We could not load the editorial desk.", error.message);
  }
}

async function openArticleFromUrl() {
  const identifier = getQueryParams().get("article");
  if (!identifier) {
    restoreBlogsPageMetadata();
    return;
  }
  await openDetail(identifier, { syncUrl: false });
}

async function openDetail(identifier, { syncUrl = true } = {}) {
  if (!identifier) {
    return;
  }

  try {
    const data = await apiFetch(`/blogs/${identifier}`);
    const blog = data.blog;
    const metaText = `${formatDateTime(blog.publishedAt)} - ${blog.location || "Travel guide"}`;

    document.getElementById("blogDetailTitle").textContent = blog.title;
    document.getElementById("blogDetailMeta").textContent = metaText;
    document.getElementById("blogDetailAuthor").textContent = `Written for Travel Glow by ${
      blog.author?.name || "the editorial team"
    }.`;
    document.getElementById("blogDetailContent").innerHTML = blog.content
      .split(/\n+/)
      .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
      .join("");
    document.getElementById("blogDetailTags").innerHTML = (blog.tags || [])
      .map((tag) => `<span class="chip">#${escapeHtml(tag)}</span>`)
      .join("");

    const image = document.getElementById("blogDetailImage");
    if (blog.coverImage) {
      image.src = blog.coverImage;
      image.alt = blog.title;
      image.classList.remove("hidden");
    } else {
      image.classList.add("hidden");
      image.removeAttribute("src");
      image.alt = "";
    }

    const resolvedIdentifier = blog.slug || blog._id || identifier;
    if (syncUrl) {
      updateQueryParams({ article: resolvedIdentifier }, { replace: false });
    }

    applyBlogMetadata(blog, resolvedIdentifier);
    openModal("blogDetailModal");
  } catch (error) {
    showToast(error.message, "error");
  }
}

async function submitBlog(event) {
  event.preventDefault();
  const submitButton = document.getElementById("blogSubmitBtn");
  if (!ensureAdmin()) {
    return;
  }

  const payload = {
    title: document.getElementById("blogTitle")?.value.trim() || "",
    excerpt: document.getElementById("blogExcerpt")?.value.trim() || "",
    content: document.getElementById("blogContent")?.value.trim() || "",
    location: document.getElementById("blogLocation")?.value.trim() || "",
    tags: document.getElementById("blogTags")?.value.trim() || "",
    coverImage: uploadedBlogImageData || document.getElementById("blogImageUrl")?.value.trim() || ""
  };

  if (!payload.title || !payload.excerpt || !payload.content || !payload.coverImage) {
    setFormMessage("blogFormMessage", "Title, excerpt, content, and a cover image are required.", "error");
    return;
  }

  try {
    setButtonBusy(submitButton, true, "Publishing story...");
    setFormMessage("blogFormMessage", "");

    await apiFetch("/blogs", {
      method: "POST",
      auth: true,
      body: payload
    });

    document.getElementById("blogForm")?.reset();
    uploadedBlogImageData = "";
    setFormMessage("blogFormMessage", "Story published successfully.", "success");
    await loadBlogs();
  } catch (error) {
    setFormMessage("blogFormMessage", error.message, "error");
  } finally {
    setButtonBusy(submitButton, false);
  }
}

async function deleteBlog(blogId) {
  if (!ensureAdmin()) {
    return;
  }

  const confirmed = await confirmAction({
    title: "Delete this editorial story?",
    description: "The article will be removed from the public stories page and the admin list.",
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
    showToast("Story deleted successfully.", "success");
    await loadBlogs();
  } catch (error) {
    showToast(error.message, "error");
  }
}

function clearArticleQuery({ replaceOnly = false } = {}) {
  const params = getQueryParams();
  if (!params.has("article")) {
    restoreBlogsPageMetadata();
    return;
  }

  updateQueryParams({ article: null }, { replace: replaceOnly });
  restoreBlogsPageMetadata();
}

function trimCopy(value = "", limit = 140) {
  const normalized = String(value || "").trim();
  if (normalized.length <= limit) {
    return normalized;
  }
  return `${normalized.slice(0, limit).trimEnd()}...`;
}

function restoreBlogsPageMetadata() {
  setDocumentTitle(BLOGS_TITLE);
  setHeadMeta("description", BLOGS_DESCRIPTION);
  setHeadMeta("robots", "index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1");
  setLinkHref("canonical", BLOGS_CANONICAL);
  setHeadProperty("og:site_name", SITE_NAME);
  setHeadProperty("og:title", BLOGS_TITLE);
  setHeadProperty("og:description", BLOGS_DESCRIPTION);
  setHeadProperty("og:type", "website");
  setHeadProperty("og:url", BLOGS_CANONICAL);
  setHeadProperty("og:image", DEFAULT_SOCIAL_IMAGE);
  setHeadProperty("og:image:alt", `${SITE_NAME} icon`);
  setHeadMeta("twitter:card", "summary");
  setHeadMeta("twitter:title", BLOGS_TITLE);
  setHeadMeta("twitter:description", BLOGS_DESCRIPTION);
  setHeadMeta("twitter:image", DEFAULT_SOCIAL_IMAGE);
  setHeadMeta("twitter:image:alt", `${SITE_NAME} icon`);
  clearDynamicBlogMeta();
  setBlogStructuredData(null);
}

function applyBlogMetadata(blog, identifier) {
  const resolvedSlug = blog.slug || identifier || blog._id;
  const articleUrl = `${BLOGS_CANONICAL}?article=${encodeURIComponent(resolvedSlug)}`;
  const description = trimCopy(blog.excerpt || BLOGS_DESCRIPTION, 160);
  const image = blog.coverImage || DEFAULT_SOCIAL_IMAGE;
  const publishedTime = blog.publishedAt || blog.createdAt || blog.updatedAt || "";
  const modifiedTime = blog.updatedAt || blog.publishedAt || "";
  const authorName = blog.author?.name || "the editorial team";

  setDocumentTitle(`${blog.title} | ${SITE_NAME}`);
  setHeadMeta("description", description);
  setHeadMeta("robots", "index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1");
  setLinkHref("canonical", articleUrl);
  setHeadProperty("og:site_name", SITE_NAME);
  setHeadProperty("og:title", blog.title);
  setHeadProperty("og:description", description);
  setHeadProperty("og:type", "article");
  setHeadProperty("og:url", articleUrl);
  setHeadProperty("og:image", image);
  setHeadProperty("og:image:alt", blog.title);
  setHeadMeta("twitter:card", "summary");
  setHeadMeta("twitter:title", blog.title);
  setHeadMeta("twitter:description", description);
  setHeadMeta("twitter:image", image);
  setHeadMeta("twitter:image:alt", blog.title);
  setDynamicMeta("article:published_time", publishedTime);
  setDynamicMeta("article:modified_time", modifiedTime);
  setDynamicMeta("article:author", authorName);
  setBlogStructuredData(blog, articleUrl, description, image, publishedTime, modifiedTime, authorName);
}

function setDocumentTitle(title) {
  document.title = title;
}

function setHeadMeta(name, content) {
  if (!content) {
    return;
  }

  let tag = document.head.querySelector(`meta[name="${name}"]`);
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute("name", name);
    document.head.appendChild(tag);
  }
  tag.setAttribute("content", content);
}

function setHeadProperty(property, content) {
  if (!content) {
    return;
  }

  let tag = document.head.querySelector(`meta[property="${property}"]`);
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute("property", property);
    document.head.appendChild(tag);
  }
  tag.setAttribute("content", content);
}

function setLinkHref(rel, href) {
  if (!href) {
    return;
  }

  let tag = document.head.querySelector(`link[rel="${rel}"]`);
  if (!tag) {
    tag = document.createElement("link");
    tag.setAttribute("rel", rel);
    document.head.appendChild(tag);
  }
  tag.setAttribute("href", href);
}

function setDynamicMeta(name, content) {
  if (!content) {
    return;
  }

  let tag = document.head.querySelector(`meta[data-blog-dynamic-meta="true"][name="${name}"]`);
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute("name", name);
    tag.setAttribute("data-blog-dynamic-meta", "true");
    document.head.appendChild(tag);
  }
  tag.setAttribute("content", content);
}

function clearDynamicBlogMeta() {
  document.head.querySelectorAll('meta[data-blog-dynamic-meta="true"]').forEach((tag) => tag.remove());
}

function setBlogStructuredData(blog, articleUrl, description, image, publishedTime, modifiedTime, authorName) {
  const scriptId = "blogStructuredData";
  const existing = document.getElementById(scriptId);

  if (!blog) {
    existing?.remove();
    return;
  }

  const payload = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: blog.title,
    description,
    image,
    datePublished: publishedTime || undefined,
    dateModified: modifiedTime || undefined,
    author: {
      "@type": "Person",
      name: authorName
    },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      logo: {
        "@type": "ImageObject",
        url: DEFAULT_SOCIAL_IMAGE
      }
    },
    mainEntityOfPage: articleUrl,
    articleSection: ARTICLE_SECTION,
    keywords: (blog.tags || []).length ? (blog.tags || []).join(", ") : undefined
  };

  const serialized = JSON.stringify(payload, null, 2);
  if (existing) {
    existing.textContent = serialized;
    return;
  }

  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.id = scriptId;
  script.textContent = serialized;
  document.head.appendChild(script);
}
