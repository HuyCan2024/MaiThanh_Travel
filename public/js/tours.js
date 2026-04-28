import {
  apiFetch,
  closeModal,
  ensureLoggedIn,
  escapeHtml,
  formatCurrency,
  formatDate,
  getAuthState,
  getQueryParams,
  initPage,
  openModal,
  renderEmptyState,
  renderSkeleton,
  setButtonBusy,
  setFormMessage,
  showToast,
  updateQueryParams
} from "/js/common.js";

const pageState = {
  tours: [],
  selectedTour: null,
  filters: {
    q: "",
    location: "",
    minPrice: "",
    maxPrice: "",
    sort: "latest"
  }
};

document.addEventListener("DOMContentLoaded", async () => {
  await initPage("tours");
  hydrateFiltersFromUrl();
  setMinDate();
  bindEvents();
  await loadTours();
});

function bindEvents() {
  document.getElementById("tourFiltersForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const nextFilters = collectFiltersFromForm();

    if (nextFilters.minPrice && nextFilters.maxPrice && Number(nextFilters.minPrice) > Number(nextFilters.maxPrice)) {
      setFormMessage("tourFilterError", "Minimum price cannot be greater than maximum price.", "error");
      return;
    }

    pageState.filters = nextFilters;
    updateQueryParams(pageState.filters);
    await loadTours();
  });

  document.getElementById("tourResetBtn")?.addEventListener("click", async () => {
    pageState.filters = {
      q: "",
      location: "",
      minPrice: "",
      maxPrice: "",
      sort: "latest"
    };
    hydrateForm(pageState.filters);
    updateQueryParams(pageState.filters);
    setFormMessage("tourFilterError", "");
    await loadTours();
  });

  document.getElementById("toursGrid")?.addEventListener("click", (event) => {
    const button = event.target.closest(".book-tour-btn");
    if (!button) {
      return;
    }

    const tourId = button.getAttribute("data-tour-id");
    const tour = pageState.tours.find((item) => item._id === tourId);
    if (!tour) {
      return;
    }

    if (!ensureLoggedIn("Sign in before you reserve a departure.")) {
      return;
    }

    pageState.selectedTour = tour;
    document.getElementById("bookingModalTitle").textContent = `Reserve ${tour.title}`;
    document.getElementById("bookingSummary").innerHTML = renderBookingSummary(tour);
    primeBookingDefaults(tour);
    setFormMessage("bookingFormMessage", "");
    openModal("bookingModal");
  });

  document.getElementById("bookingForm")?.addEventListener("submit", submitBooking);
}

async function loadTours() {
  const container = document.getElementById("toursGrid");
  const empty = document.getElementById("toursEmpty");
  renderSkeleton(container, "card", 6);
  empty.classList.add("hidden");

  try {
    setFormMessage("tourFilterError", "");
    const query = new URLSearchParams();
    Object.entries(pageState.filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        query.set(key, value);
      }
    });

    const data = await apiFetch(`/tours${query.toString() ? `?${query}` : ""}`);
    pageState.tours = data.tours || [];

    hydrateLocationOptions(data.filters?.locations || []);
    renderActivePills();
    renderResultsSummary(data.filters?.total || pageState.tours.length);

    if (!pageState.tours.length) {
      container.innerHTML = "";
      empty.classList.remove("hidden");
      empty.innerHTML = renderEmptyState(
        "No tours match this filter set.",
        "Try a broader destination, reduce the price constraints, or reset the filters."
      );
      return;
    }

    container.innerHTML = pageState.tours.map(renderTourCard).join("");
  } catch (error) {
    pageState.tours = [];
    container.innerHTML = "";
    empty.classList.remove("hidden");
    empty.innerHTML = renderEmptyState("We could not load tours.", error.message);
    setFormMessage("tourFilterError", error.message, "error");
  }
}

async function submitBooking(event) {
  event.preventDefault();
  const submitButton = document.getElementById("bookingSubmitBtn");
  if (!pageState.selectedTour) {
    return;
  }

  const auth = getAuthState();
  if (!auth.user) {
    showToast("Please sign in again to complete the reservation.", "error");
    return;
  }

  const travelDate = document.getElementById("bookingDate")?.value || "";
  const guests = Number(document.getElementById("bookingGuests")?.value || 0);
  const notes = document.getElementById("bookingNotes")?.value.trim() || "";

  if (!travelDate) {
    setFormMessage("bookingFormMessage", "Choose a travel date before confirming the booking.", "error");
    document.getElementById("bookingDate")?.focus();
    return;
  }

  if (!Number.isInteger(guests) || guests < 1) {
    setFormMessage("bookingFormMessage", "Guests must be at least 1.", "error");
    document.getElementById("bookingGuests")?.focus();
    return;
  }

  try {
    setButtonBusy(submitButton, true, "Confirming booking…");
    setFormMessage("bookingFormMessage", "");

    await apiFetch("/bookings", {
      method: "POST",
      auth: true,
      body: {
        tourId: pageState.selectedTour._id,
        travelDate,
        guests,
        notes
      }
    });

    closeModal("bookingModal");
    document.getElementById("bookingForm")?.reset();
    setMinDate();
    showToast(
      `Booking confirmed for ${formatDate(travelDate)}. Open your dashboard to follow the reservation status.`,
      "success"
    );
  } catch (error) {
    setFormMessage("bookingFormMessage", error.message, "error");
  } finally {
    setButtonBusy(submitButton, false);
  }
}

function hydrateFiltersFromUrl() {
  const params = getQueryParams();
  pageState.filters = {
    q: params.get("q") || "",
    location: params.get("location") || "",
    minPrice: params.get("minPrice") || "",
    maxPrice: params.get("maxPrice") || "",
    sort: params.get("sort") || "latest"
  };
  hydrateForm(pageState.filters);
}

function hydrateForm(filters) {
  document.getElementById("tourKeyword").value = filters.q;
  document.getElementById("tourLocation").value = filters.location;
  document.getElementById("tourMinPrice").value = filters.minPrice;
  document.getElementById("tourMaxPrice").value = filters.maxPrice;
  document.getElementById("tourSort").value = filters.sort;
}

function collectFiltersFromForm() {
  return {
    q: document.getElementById("tourKeyword")?.value.trim() || "",
    location: document.getElementById("tourLocation")?.value || "",
    minPrice: document.getElementById("tourMinPrice")?.value.trim() || "",
    maxPrice: document.getElementById("tourMaxPrice")?.value.trim() || "",
    sort: document.getElementById("tourSort")?.value || "latest"
  };
}

function hydrateLocationOptions(locations) {
  const select = document.getElementById("tourLocation");
  if (!select) {
    return;
  }

  const currentValue = pageState.filters.location;
  select.innerHTML = `
    <option value="">All destinations</option>
    ${locations.map((location) => `<option value="${escapeHtml(location)}">${escapeHtml(location)}</option>`).join("")}
  `;
  select.value = currentValue;
}

function renderResultsSummary(total) {
  const container = document.getElementById("tourResultsSummary");
  if (!container) {
    return;
  }

  const labels = [];
  if (pageState.filters.location) {
    labels.push(pageState.filters.location);
  }
  if (pageState.filters.q) {
    labels.push(`search: ${pageState.filters.q}`);
  }
  if (pageState.filters.minPrice || pageState.filters.maxPrice) {
    labels.push(
      `budget ${pageState.filters.minPrice || "0"}-${pageState.filters.maxPrice || "max"}`
    );
  }

  const context = labels.length ? `Filtered by ${labels.join(" • ")}` : "Showing all available departures";
  container.textContent = `${total} results • ${context}`;
}

function renderActivePills() {
  const container = document.getElementById("tourActivePills");
  if (!container) {
    return;
  }

  const pills = [];
  if (pageState.filters.q) {
    pills.push(`<span class="chip chip-active">Search: ${escapeHtml(pageState.filters.q)}</span>`);
  }
  if (pageState.filters.location) {
    pills.push(`<span class="chip chip-active">Destination: ${escapeHtml(pageState.filters.location)}</span>`);
  }
  if (pageState.filters.minPrice) {
    pills.push(`<span class="chip chip-active">Min ${escapeHtml(pageState.filters.minPrice)}</span>`);
  }
  if (pageState.filters.maxPrice) {
    pills.push(`<span class="chip chip-active">Max ${escapeHtml(pageState.filters.maxPrice)}</span>`);
  }
  if (pageState.filters.sort && pageState.filters.sort !== "latest") {
    pills.push(`<span class="chip chip-active">Sort: ${escapeHtml(pageState.filters.sort)}</span>`);
  }

  container.innerHTML = pills.join("");
}

function renderTourCard(tour) {
  const highlightHtml = (tour.highlights || []).slice(0, 3).map((item) => `<span class="chip">${escapeHtml(item)}</span>`).join("");
  const nextDate = Array.isArray(tour.startDates) && tour.startDates.length ? formatDate(tour.startDates[0]) : "Flexible";

  return `
    <article class="card tour-card">
      <div class="tour-card-media">
        <img
          src="${escapeHtml(tour.image)}"
          alt="${escapeHtml(tour.title)}"
          width="960"
          height="640"
          loading="lazy"
        />
      </div>
      <div class="tour-card-body">
        <div class="tour-meta">
          <span>${escapeHtml(tour.location)}</span>
          <span>Rating ${Number(tour.rating || 0).toFixed(1)}</span>
        </div>
        <h3 class="tour-title">${escapeHtml(tour.title)}</h3>
        <p class="tour-description">${escapeHtml(trimCopy(tour.description, 148))}</p>
        <div class="chip-row">${highlightHtml}</div>
        <div class="tour-meta">
          <span>${escapeHtml(tour.duration)}</span>
          <span>Next departure ${escapeHtml(nextDate)}</span>
        </div>
        <div class="tour-footer">
          <div>
            <strong class="tour-price">${formatCurrency(tour.price)}</strong>
            <p class="mini-text">Up to ${escapeHtml(String(tour.maxGroupSize || 12))} travellers</p>
          </div>
          <button class="btn btn-primary book-tour-btn" type="button" data-tour-id="${tour._id}" data-testid="book-tour-btn">
            Reserve now
          </button>
        </div>
      </div>
    </article>
  `;
}

function renderBookingSummary(tour) {
  const nextDate = Array.isArray(tour.startDates) && tour.startDates.length ? formatDate(tour.startDates[0]) : "Choose a custom date";

  return `
    <div class="chip-row">
      <span class="chip">${escapeHtml(tour.location)}</span>
      <span class="chip">${escapeHtml(tour.duration)}</span>
      <span class="chip">Next ${escapeHtml(nextDate)}</span>
    </div>
    <h3 class="section-title">${escapeHtml(tour.title)}</h3>
    <p class="section-copy">${escapeHtml(trimCopy(tour.description, 150))}</p>
    <div class="tour-footer">
      <strong class="tour-price">${formatCurrency(tour.price)} / guest</strong>
      <span class="mini-text">Rating ${Number(tour.rating || 0).toFixed(1)} • Group up to ${escapeHtml(
    String(tour.maxGroupSize || 12)
  )}</span>
    </div>
  `;
}

function primeBookingDefaults(tour) {
  const bookingDate = document.getElementById("bookingDate");
  const bookingGuests = document.getElementById("bookingGuests");
  const bookingNotes = document.getElementById("bookingNotes");

  if (bookingDate) {
    const today = new Date();
    const nextFutureDate = Array.isArray(tour.startDates)
      ? tour.startDates.find((value) => new Date(value) >= today)
      : null;
    bookingDate.value = nextFutureDate ? toDateInputValue(nextFutureDate) : "";
  }

  if (bookingGuests) {
    bookingGuests.value = "1";
  }

  if (bookingNotes) {
    bookingNotes.value = "";
  }
}

function setMinDate() {
  const input = document.getElementById("bookingDate");
  if (!input) {
    return;
  }

  input.min = toDateInputValue(new Date());
}

function toDateInputValue(value) {
  const date = new Date(value);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function trimCopy(value = "", limit = 120) {
  const normalized = String(value || "").trim();
  if (normalized.length <= limit) {
    return normalized;
  }
  return `${normalized.slice(0, limit).trimEnd()}…`;
}
