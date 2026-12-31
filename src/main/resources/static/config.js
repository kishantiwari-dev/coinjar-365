// Uses local Spring Boot on localhost, and Render backend everywhere else (e.g., Vercel).
const isLocalHost =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1";
window.COINJAR_API_BASE = isLocalHost
  ? ""
  : "https://coinjar-365-api.onrender.com";

// Kishan Tiwari's LinkedIn profile URL
window.COINJAR_LINKEDIN_URL =
  "https://www.linkedin.com/in/kishan-tiwari-1891b9372/";
