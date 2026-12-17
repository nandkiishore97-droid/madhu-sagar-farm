// IMPORTANT: Replace this with the farmhouse owner's WhatsApp number.
 // Use country code + number, digits only. Example for India: 919876543210
const WHATSAPP_NUMBER = "91XXXXXXXXXX";

const menuButton = document.querySelector(".menu-toggle");
const nav = document.querySelector(".nav");
menuButton.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  menuButton.setAttribute("aria-expanded", String(open));
});
nav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
  nav.classList.remove("open");
  menuButton.setAttribute("aria-expanded", "false");
}));

document.getElementById("year").textContent = new Date().getFullYear();

const dateInput = document.querySelector('input[name="checkin"]');
dateInput.min = new Date().toISOString().split("T")[0];

document.getElementById("booking-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (WHATSAPP_NUMBER.includes("X")) {
    alert("Please add the farmhouse WhatsApp number in script.js before accepting enquiries.");
    return;
  }
  const data = new FormData(event.currentTarget);
  const message = [
    "Hello Madhu Sagar Farm! I'd like to enquire about a booking.",
    `Name: ${data.get("name")}`,
    `Phone: ${data.get("phone")}`,
    `Check-in: ${data.get("checkin")}`,
    `Guests: ${data.get("guests")}`,
    `Message: ${data.get("message") || "—"}`
  ].join("\\n");
  window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`, "_blank", "noopener");
});
