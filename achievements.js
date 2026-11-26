
// ==========================================
// BIRD LAB - LAB ACHIEVEMENTS
// Google Apps Script Integration
// ==========================================

const SHEET_URL = "https://script.google.com/macros/s/AKfycbxoS1-PPRnLcwrmtWrpRY8QijuKJFaYNwFYHq-iLIczinVS478nP5c0FkBGPmp9dqaxJg/exec";

const gallery = document.getElementById("achievementsGallery");
const emptyMessage = document.getElementById("noAchievements");

let allAchievements = [];
let currentFilter = "All";

const ACHIEVEMENT_IMAGE_RULES = [
    {
        keywords: ["best research paper", "paper award", "best paper"],
        src: "achievement-paper-award.jpg"
    },
    {
        keywords: ["international conference", "international"],
        src: "achievement-international-conference.jpg"
    },
    {
        keywords: ["research excellence", "excellence award", "excellence"],
        src: "achievement-excellence-award.jpg"
    },
    {
        keywords: ["patent", "intellectual property"],
        src: "achievement-patent.jpg"
    },
    {
        keywords: ["workshop", "hands-on", "training"],
        src: "achievement-workshop.jpg"
    },
    {
        keywords: ["student research", "showcased", "research projects", "student"],
        src: "achievement-student-research.jpg"
    },
    {
        keywords: ["national conference", "national"],
        src: "achievement-national-conference.jpg"
    }
];

const DEFAULT_ACHIEVEMENT_IMAGES = ACHIEVEMENT_IMAGE_RULES.map(rule => rule.src);

function isPlaceholderMediaURL(url) {
    if (!url) return true;
    try {
        const parsed = new URL(url, window.location.href);
        const host = parsed.hostname.toLowerCase();
        return (
            host === "example.com" ||
            host.endsWith(".example.com") ||
            host === "example.org" ||
            host.endsWith(".example.org") ||
            host === "example.net" ||
            host.endsWith(".example.net")
        );
    } catch (error) {
        return false;
    }
}

function resolveAchievementImage(item, fallbackIndex = 0) {
    const text = (
        (item && item.title ? item.title : "") +
        " " +
        (item && item.description ? item.description : "")
    ).toLowerCase();

    for (const rule of ACHIEVEMENT_IMAGE_RULES) {
        if (rule.keywords.some(keyword => text.includes(keyword))) {
            return rule.src;
        }
    }

    return DEFAULT_ACHIEVEMENT_IMAGES[
        Math.abs(fallbackIndex) % DEFAULT_ACHIEVEMENT_IMAGES.length
    ];
}

// ==========================================
// VALIDATE & NORMALIZE MEDIA URL
// ==========================================

function getField(item, keys) {
    if (!item || typeof item !== "object") return "";
    for (const key of keys) {
        if (item[key] !== undefined && item[key] !== null) {
            const val = String(item[key]).trim();
            if (val !== "") return val;
        }
    }
    return "";
}

function safeURL(rawUrl) {
    if (!rawUrl) return "";
    let url = String(rawUrl).trim();
    if (!url) return "";

    if (url.includes(",") && !url.startsWith("data:")) {
        url = url.split(",")[0].trim();
    }

    if (/^data:image\/[a-zA-Z0-9.+-]+;base64,/i.test(url)) {
        return url;
    }

    if (/^[a-zA-Z0-9_-]{25,50}$/.test(url)) {
        return "https://drive.google.com/file/d/" + url + "/view";
    }

    if (/^(javascript|vbscript|data|file):/i.test(url)) {
        return "";
    }

    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(url)) {
        return url;
    }

    try {
        const parsed = new URL(url);
        if (parsed.protocol === "https:" || parsed.protocol === "http:") {
            return parsed.href;
        }
    } catch (error) {
        return "";
    }

    return "";
}

function extractDriveId(url) {
    if (!url || /^data:/i.test(url)) return "";

    const fileDMatch = url.match(/\/(?:file\/d|d)\/([a-zA-Z0-9_-]{15,})/i);
    if (fileDMatch) return fileDMatch[1];

    const idParamMatch = url.match(/[?&]id=([a-zA-Z0-9_-]{15,})/i);
    if (idParamMatch) return idParamMatch[1];

    if (/^[a-zA-Z0-9_-]{25,50}$/.test(url)) {
        return url;
    }

    return "";
}

function getDriveImageCandidates(driveId) {
    const id = encodeURIComponent(driveId);
    return [
        "https://lh3.googleusercontent.com/d/" + id + "=w1200",
        "https://drive.google.com/thumbnail?id=" + id + "&sz=w1000",
        "https://drive.usercontent.google.com/download?id=" + id + "&export=view"
    ];
}

function isPlaceholderURL(url) {
    return /^https?:\/\/(www\.)?example\.(com|org|net)(\/|$)/i.test(String(url || "").trim());
}

function getRelatedAchievementImage(item, rawUrl) {
    const title = String(item && item.title ? item.title : "").toLowerCase();
    const url = String(rawUrl || "").toLowerCase();

    if (title.includes("paper") || url.includes("image1.")) {
        return "achievement-paper-award.jpg";
    }
    if (title.includes("international conference") || url.includes("image2.")) {
        return "bio-inspired.jpg.jpeg";
    }
    if (title.includes("excellence") || url.includes("image3.")) {
        return "achievement-excellence-award.jpg";
    }
    if (title.includes("patent") || url.includes("image4.")) {
        return "achievement-patent.jpg";
    }
    if (title.includes("student") || url.includes("image5.")) {
        return "achievement-student-research.jpg";
    }
    if (title.includes("workshop") || url.includes("image6.")) {
        return "achievement-workshop.jpg";
    }
    if (title.includes("national conference") || url.includes("image7.")) {
        return "c2.jpeg";
    }
    return "bio-inspired.jpg.jpeg";
}

function normalizeType(rawType) {
    const t = String(rawType || "").trim().toLowerCase();
    if (!t || t === "photo" || t === "photos" || t === "image" || t === "images") {
        return "Photo";
    }
    if (t === "video" || t === "videos") {
        return "Video";
    }
    if (t === "certificate" || t === "certificates" || t === "cert") {
        return "Certificate";
    }
    return rawType.trim();
}

// ==========================================
// YOUTUBE VIDEO EMBED
// ==========================================

function getYouTubeEmbed(url) {
    try {
        const parsed = new URL(url);

        if (parsed.hostname === "youtu.be") {
            const id = parsed.pathname.slice(1).split("/")[0];
            return id ? "https://www.youtube.com/embed/" + id : "";
        }

        if (parsed.hostname.endsWith("youtube.com")) {
            if (parsed.pathname === "/watch") {
                const videoId = parsed.searchParams.get("v");
                if (videoId) {
                    return "https://www.youtube.com/embed/" + videoId;
                }
            }

            if (parsed.pathname.startsWith("/shorts/")) {
                const shortId = parsed.pathname.split("/")[2];
                if (shortId) {
                    return "https://www.youtube.com/embed/" + shortId;
                }
            }

            if (parsed.pathname.startsWith("/embed/")) {
                return parsed.href;
            }
        }
    } catch (error) {
        return "";
    }

    return "";
}

// ==========================================
// LOAD DATA FROM GOOGLE SHEET
// ==========================================

async function loadAchievements() {

    try {

        const requestUrl =
            SHEET_URL + (SHEET_URL.includes("?") ? "&" : "?") + "t=" + Date.now();
        const response = await fetch(requestUrl);

        if (!response.ok) {
            throw new Error("Unable to fetch Google Sheet");
        }

        const payload = await response.json();
        const rows = Array.isArray(payload)
            ? payload
            : (Array.isArray(payload?.data) ? payload.data : (Array.isArray(payload?.value) ? payload.value : null));

        if (!Array.isArray(rows)) {
            throw new Error(
                (payload && payload.error) || "Invalid Google Sheet data"
            );
        }

        allAchievements = rows.map(item => ({

            title: getField(item, ["Title", "title", "Name", "name"]),
            description: getField(item, ["Description", "description", "Details", "details"]),
            type: normalizeType(getField(item, ["Type", "type", "Category", "category"])),
            mediaURL: getField(item, [
                "MediaURL",
                "Media URL",
                "mediaURL",
                "mediaUrl",
                "ImageURL",
                "Image URL",
                "Image",
                "Photo",
                "URL",
                "Link"
            ]),
            date: getField(item, ["Date", "date"])

        })).filter(item => {
            const title = item.title.trim();
            if (!title || title === "```" || title.startsWith("**Note:")) {
                return false;
            }
            return Boolean(item.mediaURL) || item.type.trim().toLowerCase() === "photo";
        });

        displayAchievements();

    } catch (error) {

        console.error("Achievements Error:", error);

        gallery.innerHTML = "";

        const message = document.createElement("p");

        message.className = "loading-message";

        message.textContent =
            "Unable to load achievements. Please check your Google Sheet and Apps Script deployment.";

        gallery.appendChild(message);

        emptyMessage.style.display = "none";
    }
}

// ==========================================
// CREATE ACHIEVEMENT CARD
// ==========================================

function createCard(item, index = 0) {

    const card = document.createElement("article");

    card.className = "achievement-card";

    const type = item.type.trim().toLowerCase();

    const url = safeURL(item.mediaURL);

    if (!url && type !== "photo") return null;

    const mediaContainer = document.createElement("div");

    // PHOTO

    if (type === "photo") {

        const fallbackLocal = resolveAchievementImage(item, index);
        let candidates;

        if (!url || isPlaceholderMediaURL(url)) {
            candidates = [fallbackLocal];
        } else {
            const driveId = extractDriveId(url);
            candidates = driveId ? getDriveImageCandidates(driveId) : [url];
            if (!candidates.includes(fallbackLocal)) {
                candidates.push(fallbackLocal);
            }
        }
        let attempt = 0;

        const img = document.createElement("img");

        img.alt = item.title;
        img.className = "achievement-media";
        img.loading = "lazy";
        img.referrerPolicy = "no-referrer";
        img.src = candidates[attempt];

        img.onerror = () => {
            attempt += 1;
            if (attempt < candidates.length) {
                img.src = candidates[attempt];
                return;
            }
            const fallback = document.createElement("div");
            fallback.className = "achievement-media";
            fallback.style.display = "flex";
            fallback.style.alignItems = "center";
            fallback.style.justifyContent = "center";
            fallback.style.color = "#68798b";
            fallback.style.fontSize = "14px";
            fallback.textContent = "Image unavailable";
            img.replaceWith(fallback);
        };

        mediaContainer.appendChild(img);

    }

    // VIDEO

    else if (type === "video") {

        const embedURL = getYouTubeEmbed(url);
        const driveId = extractDriveId(url);

        if (embedURL) {

            const iframe = document.createElement("iframe");

            iframe.src = embedURL;
            iframe.className = "achievement-media";
            iframe.title = item.title;

            iframe.allow =
                "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";

            iframe.allowFullscreen = true;

            mediaContainer.appendChild(iframe);

        }

        else if (driveId) {

            const iframe = document.createElement("iframe");

            iframe.src = "https://drive.google.com/file/d/" + encodeURIComponent(driveId) + "/preview";
            iframe.className = "achievement-media";
            iframe.title = item.title;
            iframe.allowFullscreen = true;

            mediaContainer.appendChild(iframe);

        }

        else if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) {

            const video = document.createElement("video");

            video.src = url;
            video.controls = true;
            video.preload = "metadata";
            video.className = "achievement-media";

            mediaContainer.appendChild(video);

        }

        else {
            return null;
        }

    }

    // CERTIFICATE

    else if (type === "certificate") {

        const placeholder = document.createElement("div");

        placeholder.className =
            "achievement-media certificate-placeholder";

        placeholder.textContent = "📄 Certificate";

        placeholder.style.display = "flex";
        placeholder.style.alignItems = "center";
        placeholder.style.justifyContent = "center";
        placeholder.style.fontSize = "25px";

        mediaContainer.appendChild(placeholder);

    }

    else {
        return null;
    }

    // CARD CONTENT

    const content = document.createElement("div");

    content.className = "achievement-content";

    const badge = document.createElement("span");

    badge.className = "achievement-type";

    badge.textContent = item.type;

    const title = document.createElement("h3");

    title.textContent = item.title;

    const description = document.createElement("p");

    description.textContent = item.description;

    content.append(badge, title, description);

    // DATE

    if (item.date) {

        const date = document.createElement("span");

        date.className = "achievement-date";

        date.textContent = item.date;

        content.appendChild(date);
    }

    // CERTIFICATE LINK

    if (type === "certificate") {

        const link = document.createElement("a");

        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.className = "certificate-link";

        link.textContent = "View Certificate";

        content.appendChild(link);
    }

    card.append(mediaContainer, content);

    return card;
}

// ==========================================
// DISPLAY ACHIEVEMENTS
// ==========================================

function displayAchievements() {

    gallery.innerHTML = "";

    const filtered = allAchievements.filter(item =>

        currentFilter === "All" ||

        item.type.trim().toLowerCase() ===
        currentFilter.toLowerCase()

    );

    let count = 0;

    filtered.forEach((item, index) => {

        const card = createCard(item, index);

        if (card) {

            gallery.appendChild(card);

            count++;
        }
    });

    emptyMessage.style.display =
        count === 0 ? "block" : "none";
}

// ==========================================
// FILTER BUTTONS
// ==========================================

document.querySelectorAll(".filter-btn").forEach(button => {

    button.addEventListener("click", () => {

        document.querySelectorAll(".filter-btn")
            .forEach(btn =>
                btn.classList.remove("active")
            );

        button.classList.add("active");

        currentFilter = button.dataset.filter;

        displayAchievements();

    });

});

// ==========================================
// INITIAL LOAD
// ==========================================

loadAchievements();

// ==========================================
// AUTOMATIC UPDATE EVERY 60 SECONDS
// ==========================================

setInterval(loadAchievements, 60000);
