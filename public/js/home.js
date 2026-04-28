import {
  apiFetch,
  escapeHtml,
  formatCompactNumber,
  formatCurrency,
  formatDate,
  initPage,
  renderEmptyState,
  renderSkeleton,
  showToast
} from "/js/common.js";

document.addEventListener("DOMContentLoaded", async () => {
  await initPage("home");
  primeLoadingState();
  await loadHomeExperience();
});

function primeLoadingState() {
  renderSkeleton(document.getElementById("homeTours"), "card", 3);
  renderSkeleton(document.getElementById("homePosts"), "list", 3);
  renderSkeleton(document.getElementById("homeBlogs"), "card", 3);
  document.getElementById("homeHeroMetrics").innerHTML = [
    metricCard("Curated Tours", "Loading…"),
    metricCard("Community Notes", "Loading…"),
    metricCard("Editorial Guides", "Loading…")
  ].join("");
  document.getElementById("homeProofBar").innerHTML = Array.from({ length: 4 })
    .map(
      () => `
        <article class="trust-card skeleton-card">
          <span class="skeleton skeleton-line short"></span>
          <span class="skeleton skeleton-line medium"></span>
        </article>
      `
    )
    .join("");
}

async function loadHomeExperience() {
  try {
    const [toursData, postsData, blogsData] = await Promise.all([
      apiFetch("/tours/featured"),
      apiFetch("/posts?limit=3"),
      apiFetch("/blogs?limit=3")
    ]);

    const tours = toursData.tours || [];
    const posts = postsData.posts || [];
    const blogs = blogsData.blogs || [];

    renderHeroMetrics(tours, posts, blogs);
    renderSpotlight(tours[0]);
    renderProofBar(tours, posts, blogs);
    renderFeaturedTours(tours.slice(0, 3));
    renderCommunityStories(posts.slice(0, 3));
    renderEditorialStories(blogs.slice(0, 3));
  } catch (error) {
    showToast(error.message, "error");
    document.getElementById("homeSpotlight").innerHTML = renderEmptyState(
      "Travel data is not available right now.",
      "Refresh the page or verify the local API and database are running."
    );
  }
}

function renderHeroMetrics(tours, posts, blogs) {
  const metrics = [
    metricCard("Curated Tours", `${formatCompactNumber(tours.length || 0)} live`),
    metricCard("Community Notes", `${formatCompactNumber(posts.length || 0)} recent`),
    metricCard("Editorial Guides", `${formatCompactNumber(blogs.length || 0)} published`)
  ];
  document.getElementById("homeHeroMetrics").innerHTML = metrics.join("");
}

function renderSpotlight(tour) {
  const container = document.getElementById("homeSpotlight");
  if (!container) {
    return;
  }

  if (!tour) {
    container.innerHTML = renderEmptyState(
      "No spotlight departure yet.",
      "Seed travel data or create a new tour to highlight this section."
    );
    return;
  }

  const nextDate = Array.isArray(tour.startDates) && tour.startDates.length ? formatDate(tour.startDates[0]) : "Flexible";

  container.innerHTML = `
    <article class="spotlight-card">
      <div class="spotlight-media">
        <img
          src="${escapeHtml(tour.image)}"
          alt="${escapeHtml(tour.title)}"
          width="960"
          height="640"
          loading="eager"
          fetchpriority="high"
        />
      </div>
      <div class="chip-row">
        <span class="chip">Rating ${Number(tour.rating || 0).toFixed(1)}</span>
        <span class="chip">Next departure ${escapeHtml(nextDate)}</span>
      </div>
      <div>
        <h3 class="section-title">${escapeHtml(tour.title)}</h3>
        <p class="section-copy">${escapeHtml(tour.description)}</p>
      </div>
      <div class="tour-meta">
        <span>${escapeHtml(tour.location)}</span>
        <span>${escapeHtml(tour.duration)}</span>
        <span>${formatCurrency(tour.price)}</span>
      </div>
      <div class="hero-actions">
        <a class="btn btn-primary" href="/tours?q=${encodeURIComponent(tour.title)}">Reserve this tour</a>
        <a class="btn btn-ghost" href="/blogs">Read planning stories</a>
      </div>
    </article>
  `;
}

function renderProofBar(tours, posts, blogs) {
  const values = [
    {
      label: "Booking-first layout",
      value: `${formatCompactNumber(tours.length || 0)} departures`,
      detail: "Quick scanning for pricing, duration, and next steps."
    },
    {
      label: "Community proof",
      value: `${formatCompactNumber(posts.length || 0)} stories`,
      detail: "Recent traveller notes surface social trust close to the buying journey."
    },
    {
      label: "Editorial depth",
      value: `${formatCompactNumber(blogs.length || 0)} guides`,
      detail: "Destination content supports planning without leaving the product."
    },
    {
      label: "After booking",
      value: "Account + Admin",
      detail: "Customer and operator states stay aligned after the reservation."
    }
  ];

  document.getElementById("homeProofBar").innerHTML = values
    .map(
      (item) => `
        <article class="trust-card">
          <strong>${escapeHtml(item.value)}</strong>
          <p>${escapeHtml(item.label)}</p>
          <p class="mini-text">${escapeHtml(item.detail)}</p>
        </article>
      `
    )
    .join("");
}

function renderFeaturedTours(tours) {
  const container = document.getElementById("homeTours");
  if (!container) {
    return;
  }

  if (!tours.length) {
    container.innerHTML = renderEmptyState("No featured tours yet.", "Seed the database to populate the featured departure grid.");
    return;
  }

  container.innerHTML = tours.map(renderTourCard).join("");
}

function renderCommunityStories(posts) {
  const container = document.getElementById("homePosts");
  if (!container) {
    return;
  }

  if (!posts.length) {
    container.innerHTML = renderEmptyState("No community stories yet.", "Invite travellers to post and this feed preview will become a social proof layer.");
    return;
  }

  container.innerHTML = posts
    .map(
      (post) => `
        <article class="post-card">
          <div class="post-head">
            <div class="post-user">
              <div class="post-user-avatar">
                <img
                  src="${escapeHtml(post.author?.avatar || "")}"
                  alt="${escapeHtml(post.author?.name || "Travel community member")}"
                  width="80"
                  height="80"
                  loading="lazy"
                />
              </div>
              <div>
                <strong>${escapeHtml(post.author?.name || "Travel community member")}</strong>
                <p class="mini-text">${escapeHtml(post.author?.role || "traveller")} • ${formatDate(post.createdAt)}</p>
              </div>
            </div>
            <span class="pill">${escapeHtml(`${post.likesCount || 0} likes`)}</span>
          </div>
          <p class="post-content">${escapeHtml(trimCopy(post.content, 160))}</p>
          <div class="chip-row">
            ${(post.tags || []).slice(0, 3).map((tag) => `<span class="chip">#${escapeHtml(tag)}</span>`).join("")}
          </div>
          <div class="post-actions">
            <a class="btn btn-ghost" href="/community">Open community</a>
          </div>
        </article>
      `
    )
    .join("");
}

function renderEditorialStories(blogs) {
  const container = document.getElementById("homeBlogs");
  if (!container) {
    return;
  }

  if (!blogs.length) {
    container.innerHTML = renderEmptyState("No editorial stories yet.", "Admin-authored destination content will appear here after publishing.");
    return;
  }

  container.innerHTML = blogs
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
              <span>${formatDate(blog.publishedAt)}</span>
            </div>
            <h3 class="card-title">${escapeHtml(blog.title)}</h3>
            <p class="card-desc">${escapeHtml(trimCopy(blog.excerpt, 140))}</p>
            <div class="post-actions">
              <a class="btn btn-ghost" href="/blogs?article=${encodeURIComponent(blog.slug || blog._id)}">Read story</a>
            </div>
          </div>
        </article>
      `
    )
    .join("");
}

function renderTourCard(tour) {
  const highlightHtml = (tour.highlights || []).slice(0, 3).map((item) => `<span class="chip">${escapeHtml(item)}</span>`).join("");
  const nextDate = Array.isArray(tour.startDates) && tour.startDates.length ? formatDate(tour.startDates[0]) : "Flexible";

  return `
    <article class="card tour-card">
      <div class="tour-card-media">
        <img src="${escapeHtml(tour.image)}" alt="${escapeHtml(tour.title)}" width="960" height="640" loading="lazy" />
      </div>
      <div class="tour-card-body">
        <div class="card-meta">
          <span>${escapeHtml(tour.location)}</span>
          <span>${escapeHtml(tour.duration)}</span>
        </div>
        <h3 class="tour-title">${escapeHtml(tour.title)}</h3>
        <p class="tour-description">${escapeHtml(trimCopy(tour.description, 144))}</p>
        <div class="chip-row">${highlightHtml}</div>
        <div class="tour-meta">
          <span>Next: ${escapeHtml(nextDate)}</span>
          <span>Group up to ${escapeHtml(String(tour.maxGroupSize || 12))}</span>
        </div>
        <div class="tour-footer">
          <strong class="tour-price">${formatCurrency(tour.price)}</strong>
          <a class="btn btn-primary" href="/tours?q=${encodeURIComponent(tour.title)}">Book now</a>
        </div>
      </div>
    </article>
  `;
}

function metricCard(label, value) {
  return `
    <article class="metric-card">
      <strong>${escapeHtml(value)}</strong>
      <p>${escapeHtml(label)}</p>
    </article>
  `;
}

function trimCopy(value = "", limit = 120) {
  const normalized = String(value || "").trim();
  if (normalized.length <= limit) {
    return normalized;
  }
  return `${normalized.slice(0, limit).trimEnd()}…`;
}
