
const COLLABORATIONS_API =
  "https://script.google.com/macros/s/AKfycbyfFGDWpqowUc6rZaZn78iRF_HfqSSccQ1HHhk8huFTezbTphMh9ACbtrrPic7zJUsf/exec";

const track = document.getElementById("track");
const progressBar = document.getElementById("progressBar");

let scrollDirection = 1;
let autoScrollTimer = null;
let isCarouselPaused = false;

// Official websites and information for collaboration partner institutions
const COLLABORATION_DETAILS = {
  sogang: {
    info: "Private Jesuit research university in Seoul, South Korea, recognized for engineering, sciences, and interdisciplinary research.",
    website: "https://www.sogang.ac.kr",
  },
  "sogang university": {
    info: "Private Jesuit research university in Seoul, South Korea, recognized for engineering, sciences, and interdisciplinary research.",
    website: "https://www.sogang.ac.kr",
  },
  "khalifa university": {
    info: "Leading public research university in Abu Dhabi, UAE, focused on advanced science, engineering, and robotics innovation.",
    website: "https://www.ku.ac.ae",
  },
  "iit delhi": {
    info: "Premier public technical and research university (Institute of National Importance) in New Delhi, India.",
    website: "https://home.iitd.ac.in",
  },
  "iit gandhinagar": {
    info: "Public engineering and research institute in Gandhinagar, Gujarat, India, known for interdisciplinary research and innovation.",
    website: "https://www.iitgn.ac.in",
  },
  "university of siena": {
    info: "Historic public research university founded in 1240 in Siena, Italy, renowned for science, engineering, medicine, and humanities.",
    website: "https://www.unisi.it",
  },
  kaist: {
    info: "South Korea's premier science and engineering research university in Daejeon, globally renowned for robotics and technology.",
    website: "https://www.kaist.ac.kr",
  },
  "cnu, korea": {
    info: "Chungnam National University — leading national flagship public research university in Daejeon, South Korea.",
    website: "https://www.cnu.ac.kr",
  },
  "cnu korea": {
    info: "Chungnam National University — leading national flagship public research university in Daejeon, South Korea.",
    website: "https://www.cnu.ac.kr",
  },
  "chungnam national university": {
    info: "Leading national flagship public research university in Daejeon, South Korea.",
    website: "https://www.cnu.ac.kr",
  },
  "jaipur foot": {
    info: "BMVSS (Jaipur, India) — humanitarian organization developing low-cost, flexible prosthetic limbs and assistive rehabilitation solutions.",
    website: "https://www.jaipurfoot.org",
  },
};

function normalizeWebsiteURL(url) {
  const trimmed = String(url || "").trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return "https://" + trimmed;
}

function getCollaborationDetails(name) {
  const normalized = String(name || "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

  if (COLLABORATION_DETAILS[normalized]) {
    return COLLABORATION_DETAILS[normalized];
  }

  const partialKey = Object.keys(COLLABORATION_DETAILS).find(
    (key) => normalized.includes(key) || key.includes(normalized)
  );
  return partialKey ? COLLABORATION_DETAILS[partialKey] : { info: "", website: "" };
}

// Read a field from a Google Sheets row
function getField(item, names) {
  const key = Object.keys(item).find((key) =>
    names.some((name) => key.trim().toLowerCase() === name.toLowerCase())
  );

  return key ? String(item[key] ?? "").trim() : "";
}

// Convert Google Drive sharing links to image URLs
function convertDriveURL(url) {
  if (!url) return "";

  const match = url.match(
    /drive\.google\.com\/(?:file\/d\/|open\?id=|thumbnail\?id=)([a-zA-Z0-9_-]+)/
  );

  if (match) {
    return `https://drive.google.com/thumbnail?id=${match[1]}&sz=w1200`;
  }

  return url;
}

// Create a clickable card with college info and website redirect
function createCollaborationCard(item) {
  const name = getField(item, ["Name", "name"]);
  const category =
    getField(item, ["Category", "category"]) || "Collaboration";
  const photo = getField(item, [
    "Photo URL",
    "PhotoURL",
    "Photo",
    "Image",
    "image",
  ]);
  const sheetWebsite = getField(item, [
    "Website",
    "Website URL",
    "Website Link",
    "College Website",
    "URL",
    "Link",
  ]);
  const sheetInfo = getField(item, [
    "Info",
    "Information",
    "Description",
    "About",
    "Details",
  ]);

  if (!name) return null;

  const fallback = getCollaborationDetails(name);
  const websiteURL = normalizeWebsiteURL(sheetWebsite || fallback.website);
  const infoText = sheetInfo || fallback.info;

  const card = document.createElement(websiteURL ? "a" : "div");
  card.className = "card";

  if (websiteURL) {
    card.href = websiteURL;
    card.target = "_blank";
    card.rel = "noopener noreferrer";
    card.title = `Visit ${name} official website`;
  }

  card.style.position = "relative";
  card.style.minHeight = "220px";
  card.style.backgroundColor = "#e5e7eb";
  card.style.backgroundSize = "cover";
  card.style.backgroundPosition = "center";
  card.style.borderRadius = "12px";
  card.style.overflow = "hidden";
  card.style.flexShrink = "0";

  if (photo) {
    const imageURL = convertDriveURL(photo);
    card.style.backgroundImage = `url("${imageURL.replace(/"/g, "%22")}")`;
  }

  const overlay = document.createElement("div");
  overlay.className = "card-overlay";

  const categoryText = document.createElement("span");
  categoryText.className = "card-category";
  categoryText.textContent = category;

  const nameText = document.createElement("h3");
  nameText.className = "card-title";
  nameText.textContent = name;

  overlay.appendChild(categoryText);
  overlay.appendChild(nameText);

  if (infoText) {
    const infoEl = document.createElement("p");
    infoEl.className = "card-info";
    infoEl.textContent = infoText;
    overlay.appendChild(infoEl);
  }

  if (websiteURL) {
    const linkBadge = document.createElement("span");
    linkBadge.className = "card-link-badge";
    linkBadge.textContent = "Visit Website ↗";
    overlay.appendChild(linkBadge);
  }

  card.appendChild(overlay);

  return card;
}

// Load collaborations from Google Sheets
async function loadCollaborations() {
  try {
    const response = await fetch(
      COLLABORATIONS_API + "?t=" + Date.now()
    );

    if (!response.ok) {
      throw new Error("API returned status " + response.status);
    }

    const result = await response.json();

    // Accept common API response formats
    const collaborations = Array.isArray(result)
      ? result
      : result.collaborations ||
        result.profiles ||
        result.data ||
        [];

    if (!Array.isArray(collaborations)) {
      throw new Error("The API did not return a list of collaborations.");
    }

    track.innerHTML = "";

    collaborations.forEach((item) => {
      const card = createCollaborationCard(item);

      if (card) {
        track.appendChild(card);
      }
    });

    if (collaborations.length === 0) {
      track.innerHTML =
        '<p style="padding:20px;color:#333;">No collaborations found. Check your Google Sheet and API response.</p>';
    }

    updateProgressBar();
    startAutoScroll();

    console.log("Collaborations loaded:", collaborations);
  } catch (error) {
    console.error("Could not load collaborations:", error);

    track.innerHTML =
      '<p style="padding:20px;color:#333;">Unable to load collaborations. Please check the API URL and Google Sheets deployment.</p>';
  }
}

// Update progress bar
function updateProgressBar() {
  if (!track || !progressBar) return;

  const maxScroll = track.scrollWidth - track.clientWidth;

  const scrollPercentage =
    maxScroll > 0 ? (track.scrollLeft / maxScroll) * 100 : 0;

  progressBar.style.width = scrollPercentage + "%";
}

if (track && progressBar) {
  track.addEventListener("scroll", updateProgressBar);
  window.addEventListener("resize", updateProgressBar);
  track.addEventListener("mouseenter", () => {
    isCarouselPaused = true;
  });
  track.addEventListener("mouseleave", () => {
    isCarouselPaused = false;
  });
  track.addEventListener("focusin", () => {
    isCarouselPaused = true;
  });
  track.addEventListener("focusout", () => {
    isCarouselPaused = false;
  });
}

// Auto-scroll back and forth
function autoScroll() {
  if (!track || isCarouselPaused) return;

  const maxScroll = track.scrollWidth - track.clientWidth;

  if (maxScroll <= 0) {
    updateProgressBar();
    return;
  }

  if (track.scrollLeft >= maxScroll - 2) {
    scrollDirection = -1;
  } else if (track.scrollLeft <= 0) {
    scrollDirection = 1;
  }

  track.scrollLeft += scrollDirection * 2;
  updateProgressBar();
}

function startAutoScroll() {
  if (autoScrollTimer) {
    clearInterval(autoScrollTimer);
  }

  scrollDirection = 1;
  autoScrollTimer = setInterval(autoScroll, 30);
}

// Start after the HTML has loaded
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", loadCollaborations);
} else {
  loadCollaborations();
}
