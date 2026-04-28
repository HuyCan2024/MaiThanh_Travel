import {
  apiFetch,
  confirmAction,
  ensureLoggedIn,
  escapeHtml,
  fileToDataUrl,
  formatDateTime,
  getAuthState,
  getQueryParams,
  initPage,
  onAuthChange,
  renderEmptyState,
  renderSkeleton,
  setButtonBusy,
  setFormMessage,
  showToast,
  updateQueryParams
} from "/js/common.js";

let uploadedImageData = "";
let postsCache = [];
let activeTag = "";

document.addEventListener("DOMContentLoaded", async () => {
  await initPage("community");
  activeTag = getQueryParams().get("tag") || "";
  bindEvents();
  await loadPosts();

  onAuthChange(async () => {
    await loadPosts();
  });
});

function bindEvents() {
  document.getElementById("postImageFile")?.addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      uploadedImageData = "";
      return;
    }

    try {
      uploadedImageData = await fileToDataUrl(file);
      showToast("Image uploaded into the composer.", "success");
    } catch (error) {
      uploadedImageData = "";
      showToast(error.message, "error");
    }
  });

  document.getElementById("postForm")?.addEventListener("submit", submitPost);
  document.getElementById("refreshFeedBtn")?.addEventListener("click", loadPosts);

  document.getElementById("communityFeed")?.addEventListener("click", async (event) => {
    const likeBtn = event.target.closest(".like-post-btn");
    if (likeBtn) {
      await toggleLike(likeBtn.getAttribute("data-post-id"));
      return;
    }

    const deleteBtn = event.target.closest(".delete-post-btn");
    if (deleteBtn) {
      await deletePost(deleteBtn.getAttribute("data-post-id"));
    }
  });

  document.getElementById("communityTagFilters")?.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-tag-filter]");
    if (!button) {
      return;
    }

    activeTag = button.getAttribute("data-tag-filter") || "";
    updateQueryParams({ tag: activeTag || null });
    await loadPosts();
  });
}

async function loadPosts() {
  const container = document.getElementById("communityFeed");
  renderSkeleton(container, "list", 4);

  try {
    const params = new URLSearchParams();
    params.set("limit", "50");
    if (activeTag) {
      params.set("tag", activeTag);
    }

    const data = await apiFetch(`/posts?${params}`);
    postsCache = data.posts || [];
    renderFeedMeta(postsCache.length);
    renderTagFilters(buildTagCloud(data.posts || []));
    renderPosts(container, postsCache);
  } catch (error) {
    renderFeedMeta(0);
    container.innerHTML = renderEmptyState("We could not load the community feed.", error.message);
  }
}

function renderFeedMeta(total) {
  const meta = document.getElementById("communityFeedMeta");
  if (!meta) {
    return;
  }

  meta.textContent = activeTag
    ? `${total} posts tagged with #${activeTag}.`
    : `${total} recent community posts across the latest stories and planning questions.`;
}

function renderTagFilters(tags) {
  const container = document.getElementById("communityTagFilters");
  if (!container) {
    return;
  }

  const items = [
    `<button class="chip chip-interactive ${!activeTag ? "chip-active" : ""}" type="button" data-tag-filter="">All topics</button>`,
    ...tags.map(
      (tag) => `
        <button
          class="chip chip-interactive ${activeTag === tag ? "chip-active" : ""}"
          type="button"
          data-tag-filter="${escapeHtml(tag)}"
        >
          #${escapeHtml(tag)}
        </button>
      `
    )
  ];

  container.innerHTML = items.join("");
}

function renderPosts(container, posts) {
  const auth = getAuthState();
  const currentId = auth.user?.id;
  const isAdmin = auth.user?.role === "admin";

  if (!posts.length) {
    container.innerHTML = renderEmptyState(
      "No community posts match this view.",
      activeTag ? "Try another tag or clear the current filter." : "Be the first traveller to publish a note."
    );
    return;
  }

  container.innerHTML = posts
    .map((post) => {
      const canDelete = isAdmin || currentId === String(post.author?._id || "");
      const liked = (post.likedBy || []).some((item) => String(item) === String(currentId));

      return `
        <article class="post-card">
          <div class="post-head">
            <div class="post-user">
              <div class="post-user-avatar">
                <img
                  src="${escapeHtml(post.author?.avatar || "")}"
                  alt="${escapeHtml(post.author?.name || "Community member")}"
                  width="80"
                  height="80"
                  loading="lazy"
                />
              </div>
              <div>
                <strong>${escapeHtml(post.author?.name || "Community member")}</strong>
                <p class="mini-text">${escapeHtml(post.author?.role || "traveller")} • ${formatDateTime(post.createdAt)}</p>
              </div>
            </div>
            <span class="pill">${escapeHtml(`${post.likesCount || 0} likes`)}</span>
          </div>
          <p class="post-content">${escapeHtml(post.content)}</p>
          ${post.image ? `<img class="post-image" src="${escapeHtml(post.image)}" alt="Community post image" width="960" height="640" loading="lazy" />` : ""}
          <div class="chip-row">
            ${(post.tags || []).map((tag) => `<span class="chip">#${escapeHtml(tag)}</span>`).join("")}
          </div>
          <div class="post-actions">
            <button class="btn ${liked ? "btn-primary" : "btn-ghost"} like-post-btn" type="button" data-post-id="${post._id}">
              ${liked ? "Unlike" : "Like"} (${post.likesCount || 0})
            </button>
            ${canDelete ? `<button class="btn btn-danger delete-post-btn" type="button" data-post-id="${post._id}">Delete</button>` : ""}
          </div>
        </article>
      `;
    })
    .join("");
}

async function submitPost(event) {
  event.preventDefault();
  const submitButton = document.getElementById("postSubmitBtn");

  if (!ensureLoggedIn("Sign in before publishing to the community.")) {
    return;
  }

  const content = document.getElementById("postContent")?.value.trim() || "";
  const imageUrl = document.getElementById("postImageUrl")?.value.trim() || "";
  const tags = document.getElementById("postTags")?.value.trim() || "";

  if (!content) {
    setFormMessage("postFormMessage", "Write a story, tip, or question before publishing.", "error");
    document.getElementById("postContent")?.focus();
    return;
  }

  try {
    setButtonBusy(submitButton, true, "Publishing post…");
    setFormMessage("postFormMessage", "");

    await apiFetch("/posts", {
      method: "POST",
      auth: true,
      body: {
        content,
        image: uploadedImageData || imageUrl,
        tags
      }
    });

    document.getElementById("postForm")?.reset();
    uploadedImageData = "";
    setFormMessage("postFormMessage", "Your post is live in the community feed.", "success");
    await loadPosts();
  } catch (error) {
    setFormMessage("postFormMessage", error.message, "error");
  } finally {
    setButtonBusy(submitButton, false);
  }
}

async function toggleLike(postId) {
  if (!ensureLoggedIn("Sign in before liking community posts.")) {
    return;
  }

  try {
    await apiFetch(`/posts/${postId}/like`, {
      method: "POST",
      auth: true
    });
    await loadPosts();
  } catch (error) {
    showToast(error.message, "error");
  }
}

async function deletePost(postId) {
  if (!ensureLoggedIn("Sign in before moderating community posts.")) {
    return;
  }

  const confirmed = await confirmAction({
    title: "Delete this community post?",
    description: "The post will be removed for everyone and cannot be restored from this screen.",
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
    showToast("Post deleted successfully.", "success");
    await loadPosts();
  } catch (error) {
    showToast(error.message, "error");
  }
}

function buildTagCloud(posts) {
  const counts = new Map();
  posts.forEach((post) => {
    (post.tags || []).forEach((tag) => {
      counts.set(tag, (counts.get(tag) || 0) + 1);
    });
  });

  return [...counts.entries()]
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .slice(0, 8)
    .map(([tag]) => tag);
}
