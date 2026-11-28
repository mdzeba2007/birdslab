import { db } from "./firebase2.js";
import {
    collection,
    getDocs,
    doc,
    setDoc,
    deleteDoc
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js";

// ============================================================
// SHARED EVENTS CONFIGURATION & STORAGE KEYS
// ============================================================

export const EVENTS_API =
    "https://script.google.com/macros/s/AKfycbxbe2jNcLtEtUN3myTvIgZE_R_cscvcaWNXezXAIKY3hQgz2Ko3fpJGGf3FLGiDyXdA/exec";

export const EVENTS_STORAGE_KEY = "birdlab_custom_events";
export const DELETED_EVENTS_KEY = "birdlab_deleted_events";
export const REGISTRATIONS_STORAGE_KEY = "birdlab_event_registrations";
export const CONNECTED_SHEET_URL =
    "https://docs.google.com/spreadsheets/d/1CSlzKRnWN2CtiKCHTJUowHMF13_MdQBHNAUml7ouAvI/edit?gid=0#gid=0";
export const ADMIN_NOTIFICATION_EMAIL = "nextgenlab1234@gmail.com";

const LEGACY_CLEANUP_KEY = "birdlab_events_cleaned_v1";

// ============================================================
// POSTER GALLERY & RESOLUTION
// ============================================================

export const LEGACY_POSTER_MAP = {
    "iitj_campus_hd.jpg": "Symmetrical Campus Roundabout Panorama.png",
    "bio-inspired.jpg": "bio-inspired.jpg.jpeg",
    "wearable-robotics.jpg": "wearable-robotics.jpg.jpeg",
    "applied-ai-robotics.jpg": "applied-ai-robotics.jpg.jpeg",
    "tele-robotics.jpg": "tele-robotics.jpg.jpeg",
    "research1.jpg": "research1.jpg.jpeg",
    "research2.jpg": "research2.jpg.jpeg",
    "research3.jpg": "research3.jpg.jpeg",
    "research6.jpg": "research6.jpg.jpeg"
};

export const UNIQUE_LAB_GALLERY = [
    { key: "iitj_campus", src: "Symmetrical Campus Roundabout Panorama.png", title: "IIT Jodhpur Permanent Campus" },
    { key: "bio_flight", src: "bio-inspired.jpg.jpeg", title: "Bio-Inspired Flapping Robot" },
    { key: "exoskeleton", src: "wearable-robotics.jpg.jpeg", title: "Wearable Bionic Exoskeleton" },
    { key: "rehab_treadmill", src: "wheelchair-treadmill.png", title: "Rehabilitation Gait Platform" },
    { key: "autonomous_rover", src: "c2.jpeg", title: "Autonomous Mobile Robotics" },
    { key: "ai_manipulator", src: "applied-ai-robotics.jpg.jpeg", title: "Vision-Guided AI Robot Arm" },
    { key: "teleoperation", src: "tele-robotics.jpg.jpeg", title: "Haptic Bilateral Tele-Robotics" },
    { key: "wing_aero", src: "research1.jpg.jpeg", title: "Flapping Wing Aerodynamics" },
    { key: "pratham_platform", src: "pratham3.0.png", title: "Pratham 3.0 Autonomous Rover" },
    { key: "micro_fabrication", src: "phrozen-mega-8k.png", title: "8K Additive Prototyping" },
    { key: "sensor_rig", src: "research2.jpg.jpeg", title: "Neuromorphic Sensor Rig" },
    { key: "actuators", src: "cubemars-ak.png", title: "High-Torque Bionic Actuator" }
];

export function resolveEventPoster(event, fallbackIndex = 0) {
    if (!event) return UNIQUE_LAB_GALLERY[fallbackIndex % UNIQUE_LAB_GALLERY.length].src;

    let poster = String(event.Poster || event["Poster Link"] || "").trim();

    if (poster.includes("drive.google.com")) {
        const fileIdMatch =
            poster.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
            poster.match(/id=([a-zA-Z0-9_-]+)/);
        if (fileIdMatch && fileIdMatch[1]) {
            return `https://lh3.googleusercontent.com/d/${fileIdMatch[1]}`;
        }
    }

    if (LEGACY_POSTER_MAP[poster]) {
        poster = LEGACY_POSTER_MAP[poster];
    }

    if (poster !== "" && !poster.includes("undefined") && !poster.includes("null")) {
        return poster;
    }

    const title = String(event.Title || "").toLowerCase();

    if (title.includes("international robotics conference") || (title.includes("conference") && title.includes("international"))) {
        return "Symmetrical Campus Roundabout Panorama.png";
    }
    if (title.includes("workshop on wearable") || title.includes("wearable robotics & exoskeletons")) {
        return "wheelchair-treadmill.png";
    }
    if (title.includes("chen") || title.includes("sarah") || title.includes("future of bio-inspired")) {
        return "c2.jpeg";
    }
    if (title.includes("winter school") || title.includes("neuromorphic")) {
        return "bio-inspired.jpg.jpeg";
    }
    if (title.includes("symposium on wearable") || title.includes("assistive robotics")) {
        return "wearable-robotics.jpg.jpeg";
    }
    if (title.includes("applied ai") || title.includes("manipulation")) {
        return "applied-ai-robotics.jpg.jpeg";
    }
    if (title.includes("tele-robotics") || title.includes("teleoperation") || title.includes("haptic")) {
        return "tele-robotics.jpg.jpeg";
    }
    if (title.includes("bird flight") || title.includes("mechanics of bird")) {
        return "research1.jpg.jpeg";
    }
    if (title.includes("pratham") || title.includes("ground robot")) {
        return "pratham3.0.png";
    }
    if (title.includes("additive") || title.includes("fabrication") || title.includes("prototyping")) {
        return "phrozen-mega-8k.png";
    }

    return UNIQUE_LAB_GALLERY[fallbackIndex % UNIQUE_LAB_GALLERY.length].src;
}

export function deduplicatePosters(eventsList) {
    const usedImages = new Set();
    eventsList.forEach(function (evt, idx) {
        let poster = resolveEventPoster(evt, idx);
        if (usedImages.has(poster)) {
            const unused = UNIQUE_LAB_GALLERY.find((g) => !usedImages.has(g.src));
            if (unused) {
                poster = unused.src;
            }
        }
        evt.Poster = poster;
        usedImages.add(poster);

        const rawLink = String(evt["Registration Link"] || "").trim();
        if (
            rawLink === "https://docs.google.com/forms" ||
            rawLink === "https://docs.google.com/forms/" ||
            rawLink === "https://docs.google.com/forms/u/0" ||
            rawLink === "https://docs.google.com/forms/u/0/"
        ) {
            evt["Registration Link"] = "";
        }
    });
    return eventsList;
}

// ============================================================
// STORAGE HELPERS & ONE-TIME HARDCODED DEFAULTS CLEANUP
// ============================================================

export function normalizeTitle(title) {
    return String(title || "").trim().toLowerCase();
}

// ============================================================
// PERMANENTLY BLOCKED EVENTS (never shown on main site)
// ============================================================

export const PERMANENTLY_BLOCKED_TITLES = [
    "test event",
    "birthday",
    "workshop"
];

export function isBlockedEvent(evt) {
    const t = normalizeTitle(evt && (evt.Title || evt.title) ? (evt.Title || evt.title) : "");
    return PERMANENTLY_BLOCKED_TITLES.some((blocked) => t === blocked || t.startsWith(blocked + " ") || t.endsWith(" " + blocked));
}

export function getTodayIsoDate() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

const BLOCKED_CLEANUP_KEY = "birdlab_events_blocked_v1";

function runLegacyCleanup() {
    try {
        // One-time legacy cleanup (remove old hardcoded defaults)
        if (!localStorage.getItem(LEGACY_CLEANUP_KEY)) {
            const stored = localStorage.getItem(EVENTS_STORAGE_KEY);
            if (stored) {
                const parsed = JSON.parse(stored);
                if (Array.isArray(parsed)) {
                    // Purge legacy hardcoded DEFAULT_LAB_EVENTS (evt_101..evt_110) and unedited sheet snapshots
                    const cleaned = parsed.filter((evt) => {
                        const id = String(evt && evt.id ? evt.id : "");
                        if (/^evt_10\d$|^evt_110$/.test(id)) return false;
                        if (id.startsWith("evt_sheet_") && !evt.editedInAdmin) return false;
                        return true;
                    });
                    localStorage.setItem(EVENTS_STORAGE_KEY, JSON.stringify(cleaned));
                }
            }
            localStorage.setItem(LEGACY_CLEANUP_KEY, "1");
        }

        // Always purge permanently blocked event titles from localStorage
        if (!localStorage.getItem(BLOCKED_CLEANUP_KEY)) {
            const stored = localStorage.getItem(EVENTS_STORAGE_KEY);
            if (stored) {
                const parsed = JSON.parse(stored);
                if (Array.isArray(parsed)) {
                    const cleaned = parsed.filter((evt) => !isBlockedEvent(evt));
                    localStorage.setItem(EVENTS_STORAGE_KEY, JSON.stringify(cleaned));
                }
            }
            // Also add their titles to the deleted-events blocklist so Firebase copies are suppressed
            addDeletedEventKeys(
                PERMANENTLY_BLOCKED_TITLES.map((t) => "title:" + t)
            );
            localStorage.setItem(BLOCKED_CLEANUP_KEY, "1");
        }
    } catch (e) {
        console.warn("Legacy events cleanup warning:", e);
    }
}

export function getStoredCustomEvents() {
    runLegacyCleanup();
    try {
        const stored = localStorage.getItem(EVENTS_STORAGE_KEY);
        if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed)) return parsed;
        }
    } catch (e) {
        console.warn("Notice: Error parsing stored custom events:", e);
    }
    return [];
}

export function saveStoredCustomEvents(events) {
    localStorage.setItem(EVENTS_STORAGE_KEY, JSON.stringify(events));
}

export function getDeletedEventKeys() {
    try {
        const stored = localStorage.getItem(DELETED_EVENTS_KEY);
        if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed)) return parsed;
        }
    } catch (e) {}
    return [];
}

export function addDeletedEventKeys(keys) {
    const current = new Set(getDeletedEventKeys());
    keys.filter(Boolean).forEach((k) => current.add(k));
    localStorage.setItem(DELETED_EVENTS_KEY, JSON.stringify(Array.from(current)));
}

export function removeDeletedEventKeys(keys) {
    const removeSet = new Set(keys.filter(Boolean));
    const updated = getDeletedEventKeys().filter((k) => !removeSet.has(k));
    localStorage.setItem(DELETED_EVENTS_KEY, JSON.stringify(updated));
}

export function clearDeletedEventKeys() {
    localStorage.removeItem(DELETED_EVENTS_KEY);
}

// ============================================================
// LIVE REMOTE SOURCES (GOOGLE SHEETS + FIREBASE CALENDAR)
// ============================================================

export async function fetchSheetEvents() {
    try {
        const response = await fetch(EVENTS_API + "?t=" + Date.now());
        if (!response.ok) return [];
        const data = await response.json();
        return (data.events || [])
            .filter((event) => String(event.Status || "").trim().toLowerCase() !== "inactive")
            .map((sheetItem, idx) => {
                const title = String(sheetItem.Title || "Untitled Event").trim();
                const sheetId = sheetItem.ID !== undefined && sheetItem.ID !== null ? String(sheetItem.ID).trim() : "";
                const sourceKey = "sheet:" + (sheetId || normalizeTitle(title) || idx);
                return {
                    id: "evt_sheet_" + (sheetId || idx),
                    source: "sheet",
                    sourceKey,
                    Title: title,
                    Type: sheetItem.Type || "Event",
                    Status: String(sheetItem.Status || "").trim().toLowerCase() === "past" ? "Past" : "Upcoming",
                    Date: sheetItem.Date || "",
                    Time: sheetItem.Time || "",
                    Location: sheetItem.Location || "",
                    "Registration Link": sheetItem["Registration Link"] || "",
                    Description: sheetItem.Description || "",
                    Poster: resolveEventPoster(sheetItem, idx)
                };
            });
    } catch (error) {
        console.warn("Notice: Google Sheets API unreachable:", error);
        return [];
    }
}

export async function fetchFirebaseCalendarEvents() {
    try {
        const snapshot = await getDocs(collection(db, "calendar"));
        const rawDocs = [];
        snapshot.forEach((docSnap) => {
            rawDocs.push({
                ...docSnap.data(),
                fbDocId: docSnap.id
            });
        });
        return rawDocs;
    } catch (error) {
        console.warn("Notice: Firebase calendar fetch error:", error);
        return [];
    }
}

function convertFirebaseDocToEvent(fbDoc, idx) {
    const title = String(fbDoc.title || fbDoc.Title || "").trim();
    const date = String(fbDoc.date || fbDoc.Date || "").trim();
    const todayStr = getTodayIsoDate();
    const isPast = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date < todayStr : false;
    const explicitStatus = String(fbDoc.status || fbDoc.Status || "").trim().toLowerCase();
    const status =
        explicitStatus === "past"
            ? "Past"
            : explicitStatus === "upcoming"
              ? "Upcoming"
              : isPast
                ? "Past"
                : "Upcoming";

    return {
        id: "evt_fb_" + (fbDoc.fbDocId || idx),
        source: "firebase",
        sourceKey: "fb:" + (fbDoc.fbDocId || normalizeTitle(title)),
        fbDocId: fbDoc.fbDocId || "",
        Title: title || "Untitled Event",
        Type: fbDoc.type || fbDoc.Type || "Event",
        Status: status,
        Date: date || "Date to be announced",
        Time: fbDoc.time || fbDoc.Time || "",
        Location: fbDoc.location || fbDoc.Location || "BIRD Lab, IIT Jodhpur",
        "Registration Link": fbDoc["Registration Link"] || "",
        Description: fbDoc.info || fbDoc.description || fbDoc.Description || "",
        Poster: resolveEventPoster({ Title: title, Type: fbDoc.type || "Event", Poster: fbDoc.poster || "" }, idx)
    };
}

// ============================================================
// SYNCHRONIZED MERGE (IDENTICAL FOR MAIN PAGE & ADMIN PANEL)
// ============================================================

export async function loadSynchronizedEvents() {
    const customEvents = getStoredCustomEvents();
    const deletedSet = new Set(getDeletedEventKeys());

    const [sheetEvents, rawFirebaseDocs] = await Promise.all([
        fetchSheetEvents(),
        fetchFirebaseCalendarEvents()
    ]);

    const merged = [...customEvents];
    const seenSourceKeys = new Set(merged.map((e) => e.sourceKey).filter(Boolean));
    const seenTitles = new Set(merged.map((e) => normalizeTitle(e.Title)).filter(Boolean));

    sheetEvents.forEach((sheetEvt) => {
        const titleKey = "title:" + normalizeTitle(sheetEvt.Title);
        if (deletedSet.has(sheetEvt.sourceKey) || deletedSet.has(titleKey)) {
            return;
        }
        if (seenSourceKeys.has(sheetEvt.sourceKey) || seenTitles.has(normalizeTitle(sheetEvt.Title))) {
            return;
        }
        merged.push(sheetEvt);
        seenSourceKeys.add(sheetEvt.sourceKey);
        seenTitles.add(normalizeTitle(sheetEvt.Title));
    });

    rawFirebaseDocs.forEach((fbDoc, idx) => {
        const title = String(fbDoc.title || fbDoc.Title || "").trim();
        if (!title) return;
        const fbEvt = convertFirebaseDocToEvent(fbDoc, merged.length + idx);
        const titleKey = "title:" + normalizeTitle(fbEvt.Title);
        if (deletedSet.has(fbEvt.sourceKey) || deletedSet.has(titleKey)) {
            return;
        }
        if (seenSourceKeys.has(fbEvt.sourceKey) || seenTitles.has(normalizeTitle(fbEvt.Title))) {
            return;
        }
        merged.push(fbEvt);
        seenSourceKeys.add(fbEvt.sourceKey);
        seenTitles.add(normalizeTitle(fbEvt.Title));
    });

    deduplicatePosters(merged);

    // Calendar entries reflect current non-deleted Firebase docs + any edited overrides or YYYY-MM-DD custom events
    const calendarEvents = [];
    const calendarSeen = new Set();

    merged.forEach((evt) => {
        const d = String(evt.Date || "").trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
            calendarEvents.push({
                date: d,
                title: evt.Title,
                info: evt.Description,
                time: evt.Time,
                location: evt.Location,
                fbDocId: evt.fbDocId || ""
            });
            calendarSeen.add(d + "|" + normalizeTitle(evt.Title));
        }
    });

    rawFirebaseDocs.forEach((fbDoc) => {
        const title = String(fbDoc.title || fbDoc.Title || "").trim();
        const sourceKey = "fb:" + (fbDoc.fbDocId || normalizeTitle(title));
        const titleKey = "title:" + normalizeTitle(title);
        if (deletedSet.has(sourceKey) || deletedSet.has(titleKey)) return;
        const key = (fbDoc.date || "") + "|" + normalizeTitle(title);
        if (!calendarSeen.has(key) && fbDoc.date) {
            calendarEvents.push(fbDoc);
            calendarSeen.add(key);
        }
    });

    return {
        events: merged,
        calendarEvents,
        sheetEvents,
        firebaseDocs: rawFirebaseDocs
    };
}

// ============================================================
// ADMIN MUTATIONS (EDIT, TOGGLE, ADD, DELETE ACROSS SOURCES)
// ============================================================

export async function upsertCustomEvent(eventObj, authInstance = null) {
    const customEvents = getStoredCustomEvents();
    const normTitle = normalizeTitle(eventObj.Title);

    const updatedEvt = {
        ...eventObj,
        editedInAdmin: true
    };

    const existingIdx = customEvents.findIndex(
        (e) =>
            String(e.id) === String(updatedEvt.id) ||
            (updatedEvt.sourceKey && e.sourceKey === updatedEvt.sourceKey) ||
            (normTitle && normalizeTitle(e.Title) === normTitle)
    );

    if (existingIdx !== -1) {
        customEvents[existingIdx] = updatedEvt;
    } else {
        customEvents.unshift(updatedEvt);
    }

    removeDeletedEventKeys([updatedEvt.sourceKey, normTitle ? "title:" + normTitle : ""]);
    saveStoredCustomEvents(customEvents);

    if (updatedEvt.fbDocId && authInstance && authInstance.currentUser) {
        try {
            const payload = {
                date: /^\d{4}-\d{2}-\d{2}$/.test(String(updatedEvt.Date || "").trim())
                    ? updatedEvt.Date.trim()
                    : updatedEvt.fbDocId,
                title: updatedEvt.Title,
                info: updatedEvt.Description,
                time: updatedEvt.Time || "",
                location: updatedEvt.Location || "",
                type: updatedEvt.Type || "Event",
                status: updatedEvt.Status
            };
            await setDoc(doc(db, "calendar", updatedEvt.fbDocId), payload);
        } catch (err) {
            console.warn("Firestore update skipped (saved locally):", err.message);
        }
    }

    return updatedEvt;
}

export async function deleteManagedEvent(eventObj, authInstance = null) {
    const customEvents = getStoredCustomEvents();
    const normTitle = normalizeTitle(eventObj.Title);

    const remaining = customEvents.filter(
        (e) =>
            String(e.id) !== String(eventObj.id) &&
            !(eventObj.sourceKey && e.sourceKey === eventObj.sourceKey) &&
            !(normTitle && normalizeTitle(e.Title) === normTitle)
    );
    saveStoredCustomEvents(remaining);

    if (
        eventObj.source === "sheet" ||
        eventObj.source === "firebase" ||
        String(eventObj.sourceKey || "").startsWith("sheet:") ||
        String(eventObj.sourceKey || "").startsWith("fb:")
    ) {
        addDeletedEventKeys([
            eventObj.sourceKey,
            normTitle ? "title:" + normTitle : ""
        ]);
    }

    if (eventObj.fbDocId && authInstance && authInstance.currentUser) {
        try {
            await deleteDoc(doc(db, "calendar", eventObj.fbDocId));
        } catch (err) {
            console.warn("Firestore delete skipped (removed locally):", err.message);
        }
    }
}
