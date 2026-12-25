// Madhu Sagar Farm - booking availability and enquiry
const WHATSAPP_NUMBER = "918770255192";
const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwhnFqg0aDMxvHSxKE-xoGxCvq6lp5zu95kgmvHxikVsDKkhjiUHMyjwMR6fU7nM0dB/exec";

const menuButton = document.querySelector(".menu-toggle");
const nav = document.querySelector(".nav");

if (menuButton && nav) {
  menuButton.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    menuButton.setAttribute("aria-expanded", String(open));
  });

  nav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
    nav.classList.remove("open");
    menuButton.setAttribute("aria-expanded", "false");
  }));
}

const yearElement = document.getElementById("year");
if (yearElement) yearElement.textContent = new Date().getFullYear();

const bookingForm = document.getElementById("booking-form");
const dateInput = bookingForm?.querySelector('input[name="checkin"]');
const slotSelect = bookingForm?.querySelector('select[name="slot"]');
const availabilityPanel = document.getElementById("availability-status");
const submitButton = bookingForm?.querySelector('button[type="submit"]');

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

if (dateInput) dateInput.min = localDateString();

const SLOT_DETAILS = [
  {
    value: "Day (9:00 AM - 7:00 PM)",
    key: "day",
    label: "Day",
    timing: "9:00 AM – 7:00 PM"
  },
  {
    value: "Night (9:00 PM - 7:00 AM)",
    key: "night",
    label: "Night",
    timing: "9:00 PM – 7:00 AM"
  },
  {
    value: "Full 24 Hours",
    key: "full24",
    label: "Full 24 Hours",
    timing: "Complete 24 hours"
  }
];

let latestAvailability = null;
let availabilityRequestNumber = 0;
let jsonpCounter = 0;

function fetchAvailability(date) {
  return new Promise((resolve, reject) => {
    const callbackName = "farmAvailabilityCallback_" + (++jsonpCounter);
    const script = document.createElement("script");
    let finished = false;

    const cleanup = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      script.remove();
      try { delete window[callbackName]; } catch (_) {
        window[callbackName] = undefined;
      }
    };

    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error("Availability check timed out. Please try again."));
    }, 15000);

    window[callbackName] = data => {
      cleanup();
      if (!data || data.success !== true || !data.slots) {
        reject(new Error(data?.error || "Could not check availability."));
        return;
      }
      resolve(data);
    };

    script.onerror = () => {
      cleanup();
      reject(new Error("Could not connect to the booking system. Please try again."));
    };

    script.src = APPS_SCRIPT_URL +
      "?action=availability&date=" + encodeURIComponent(date) +
      "&callback=" + encodeURIComponent(callbackName);

    document.head.appendChild(script);
  });
}

function safeStatus(status) {
  const allowed = ["Available", "Waiting for Confirmation", "Unavailable"];
  return allowed.includes(status) ? status : "Unavailable";
}

function statusClass(status) {
  if (status === "Available") return "available";
  if (status === "Waiting for Confirmation") return "waiting";
  return "unavailable";
}

function renderAvailability(data) {
  latestAvailability = data;

  if (!availabilityPanel || !slotSelect) return;

  availabilityPanel.innerHTML = "";

  const heading = document.createElement("p");
  heading.className = "availability-heading";
  heading.textContent = "Availability for " + data.date;
  availabilityPanel.appendChild(heading);

  const grid = document.createElement("div");
  grid.className = "availability-grid";

  SLOT_DETAILS.forEach(slot => {
    const status = safeStatus(data.slots[slot.key]);
    const item = document.createElement("div");
    item.className = "availability-item";

    const details = document.createElement("div");
    details.className = "availability-item-details";

    const name = document.createElement("strong");
    name.textContent = slot.label;

    const timing = document.createElement("small");
    timing.textContent = slot.timing;

    details.append(name, timing);

    const badge = document.createElement("span");
    badge.className = "availability-badge " + statusClass(status);
    badge.textContent = status;

    item.append(details, badge);
    grid.appendChild(item);
  });

  availabilityPanel.appendChild(grid);

  Array.from(slotSelect.options).forEach(option => {
    if (!option.value) return;

    const slot = SLOT_DETAILS.find(item => item.value === option.value);
    if (!slot) return;

    const status = safeStatus(data.slots[slot.key]);
    option.disabled = status === "Unavailable";
    option.textContent = slot.label + " — " + status;
  });

  if (slotSelect.selectedOptions[0]?.disabled) {
    slotSelect.value = "";
  }

  updateSelectedSlotMessage();
}

function updateSelectedSlotMessage() {
  if (!availabilityPanel || !slotSelect) return;

  let message = availabilityPanel.querySelector(".selected-slot-message");
  if (!message) {
    message = document.createElement("p");
    message.className = "selected-slot-message";
    availabilityPanel.appendChild(message);
  }

  if (!slotSelect.value) {
    message.textContent = "Select an available or waiting slot to send your booking request.";
    return;
  }

  const slot = SLOT_DETAILS.find(item => item.value === slotSelect.value);
  const status = slot && latestAvailability
    ? safeStatus(latestAvailability.slots[slot.key])
    : "Unavailable";

  message.textContent = status === "Unavailable"
    ? "This slot is already confirmed and unavailable. Please choose another slot."
    : status === "Waiting for Confirmation"
      ? "This slot has a pending request. You can still send your request; the farm will confirm availability."
      : "This slot is available. You can continue with your enquiry.";
}

async function refreshAvailability() {
  if (!dateInput || !dateInput.value || !availabilityPanel) return;

  const requestNumber = ++availabilityRequestNumber;
  availabilityPanel.innerHTML = '<p class="availability-loading">Checking available slots…</p>';
  latestAvailability = null;

  if (slotSelect) {
    slotSelect.value = "";
    Array.from(slotSelect.options).forEach(option => {
      if (option.value) {
        option.disabled = true;
        const slot = SLOT_DETAILS.find(item => item.value === option.value);
        if (slot) option.textContent = slot.label + " — Checking…";
      }
    });
  }

  try {
    const data = await fetchAvailability(dateInput.value);
    if (requestNumber !== availabilityRequestNumber) return;
    renderAvailability(data);
  } catch (error) {
    if (requestNumber !== availabilityRequestNumber) return;
    availabilityPanel.innerHTML = "";
    const message = document.createElement("p");
    message.className = "availability-error";
    message.textContent = error.message + " You can retry by selecting the date again.";
    availabilityPanel.appendChild(message);
  }
}

if (dateInput) {
  dateInput.addEventListener("change", refreshAvailability);
}

if (slotSelect) {
  slotSelect.addEventListener("change", updateSelectedSlotMessage);
}

if (bookingForm) {
  bookingForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (!dateInput?.value || !slotSelect?.value) {
      alert("Please select a date and a booking slot.");
      return;
    }

    // Open the tab synchronously so the browser does not block WhatsApp later.
    const whatsappWindow = window.open("about:blank", "_blank");

    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = "Checking availability…";
    }

    try {
      const data = await fetchAvailability(dateInput.value);
      renderAvailability(data);

      const selectedSlot = SLOT_DETAILS.find(item => item.value === slotSelect.value);
      const status = selectedSlot
        ? safeStatus(data.slots[selectedSlot.key])
        : "Unavailable";

      if (status === "Unavailable") {
        if (whatsappWindow) whatsappWindow.close();
        alert("Sorry, this slot is already confirmed and unavailable. Please choose another slot.");
        return;
      }

      const formData = new FormData(bookingForm);
      const message = [
        "Hello Madhu Sagar Farm! I'd like to enquire about a booking.",
        `Name: ${formData.get("name")}`,
        `Phone: ${formData.get("phone")}`,
        `Check-in: ${formData.get("checkin")}`,
        `Booking slot: ${formData.get("slot")}`,
        `Guests: ${formData.get("guests")}`,
        `Message: ${formData.get("message") || "—"}`
      ].join("\n");

      if (whatsappWindow) {
        whatsappWindow.location.href =
          "https://wa.me/" + WHATSAPP_NUMBER +
          "?text=" + encodeURIComponent(message);
      }

      // Apps Script checks the slot again while holding a lock before saving.
      HTMLFormElement.prototype.submit.call(bookingForm);

    } catch (error) {
      if (whatsappWindow) whatsappWindow.close();
      alert(error.message || "Could not verify availability. Please try again.");
    } finally {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.innerHTML = 'Send booking enquiry <span>↗</span>';
      }
    }
  });
}


// New Year welcome pass: visitor tap unlocks music and reveals the celebration.
document.body.classList.add("party-welcome-open");
const partyWelcome = document.getElementById("party-welcome");
const partyEnterButton = document.getElementById("party-enter-button");
const newYearAudio = document.getElementById("new-year-audio");

if (partyWelcome && partyEnterButton) {
  partyEnterButton.addEventListener("click", () => {
    document.body.classList.remove("party-welcome-open");
    document.body.classList.add("party-entered");

    if (newYearAudio) {
      newYearAudio.volume = 0.75;
      const playAttempt = newYearAudio.play();
      if (playAttempt && typeof playAttempt.catch === "function") {
        playAttempt.catch(() => {
          console.warn("Add new-year-party.mp3 to the website repository to enable the party music.");
        });
      }
    }

    window.setTimeout(() => partyWelcome.remove(), 1000);
  }, { once: true });
}


// Reveal the New Year event section whenever it scrolls into view.
// Do not gate this on the welcome-pass click: IntersectionObserver may fire
// before the visitor taps, and would otherwise never fire again.
const newYearFeature = document.getElementById("new-year-2027");
if (newYearFeature) {
  const revealNewYearFeature = () => {
    newYearFeature.classList.add("is-visible");
  };

  if ("IntersectionObserver" in window) {
    const newYearObserver = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        revealNewYearFeature();
        newYearObserver.disconnect();
      }
    }, { threshold: 0.12 });
    newYearObserver.observe(newYearFeature);
  } else {
    // Fallback for older browsers.
    const checkNewYearVisibility = () => {
      const bounds = newYearFeature.getBoundingClientRect();
      if (bounds.top < window.innerHeight * 0.9 && bounds.bottom > 0) {
        revealNewYearFeature();
        window.removeEventListener("scroll", checkNewYearVisibility);
      }
    };
    window.addEventListener("scroll", checkNewYearVisibility, { passive: true });
    checkNewYearVisibility();
  }
}
