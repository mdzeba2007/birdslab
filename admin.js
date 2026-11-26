import { auth } from "./firebase.js";

import {
    signInWithEmailAndPassword,
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";


// ========================================
// SETTINGS
// ========================================

const ADMIN_EMAILS = [
     "bhivraj.iitd@gmail.com",
    "nextgenlab1234@gmail.com"
];

const GOOGLE_SHEET_API =
    "https://script.google.com/macros/s/AKfycbz89GhOCt2J-EJ59n29JTttKq0IB7t2weWpC0rjxGULq8NtLp8zecN3nlm05LCQXKa_pg/exec";

const PROFILE_APPROVALS_STORAGE_KEY = "birdlab_member_approvals";


// ========================================
// ELEMENTS
// ========================================

const loginSection =
    document.getElementById("loginSection");

const dashboard =
    document.getElementById("dashboard");

const loginForm =
    document.getElementById("loginForm");

const loginMessage =
    document.getElementById("loginMessage");

const pendingProfiles =
    document.getElementById("pendingProfiles");


// ========================================
// CHECK ADMIN EMAIL
// ========================================

function isAdmin(user) {
    return Boolean(
        user &&
        user.email &&
        ADMIN_EMAILS.includes(
            user.email.toLowerCase()
        )
    );
}


// ========================================
// LOGIN
// ========================================

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document
        .getElementById("adminEmail")
        .value
        .trim()
        .toLowerCase();

    const password = document
        .getElementById("adminPassword")
        .value;

    loginMessage.textContent = "";

    try {
        await signInWithEmailAndPassword(
            auth,
            email,
            password
        );
    } catch (error) {
        console.error(error);

        loginMessage.textContent =
            "Invalid email or password.";
    }
});


// ========================================
// AUTH CHECK
// ========================================

onAuthStateChanged(auth, async (user) => {
    if (!user) {
        loginSection.style.display = "block";
        dashboard.style.display = "none";
        return;
    }

    // Check whether the logged-in email is an admin.

    if (!isAdmin(user)) {
        await signOut(auth);

        loginSection.style.display = "block";
        dashboard.style.display = "none";

        loginMessage.textContent =
            "You are not authorized.";

        return;
    }

    // Admin is authorized.

    loginSection.style.display = "none";
    dashboard.style.display = "block";

    loadPendingProfiles();
});


// ========================================
// FIELD HELPERS
// ========================================

function normalizeFieldName(value) {
    return String(value)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
}

function getField(data, possibleNames) {
    if (!data || typeof data !== "object") return "";

    const keys = Object.keys(data);

    for (const name of possibleNames) {
        const searchName = normalizeFieldName(name);
        const matchingKey = keys.find(key => {
            const actualKey = normalizeFieldName(key);
            return actualKey === searchName || actualKey.startsWith(searchName);
        });

        if (
            matchingKey &&
            data[matchingKey] !== null &&
            data[matchingKey] !== undefined &&
            String(data[matchingKey]).trim() !== ""
        ) {
            return String(data[matchingKey]).trim();
        }
    }

    return "";
}

function extractDriveId(url) {
    if (!url) return "";
    const trimmed = String(url).trim().split(",")[0].trim();
    const fileDMatch = trimmed.match(/\/(?:file\/d|d)\/([a-zA-Z0-9_-]{15,})/i);
    if (fileDMatch) return fileDMatch[1];
    const idParamMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{15,})/i);
    if (idParamMatch) return idParamMatch[1];
    if (/^[a-zA-Z0-9_-]{25,50}$/.test(trimmed)) return trimmed;
    return "";
}

function resolvePhotoURL(rawUrl) {
    if (!rawUrl) return "";
    const driveId = extractDriveId(rawUrl);
    if (driveId) {
        return `https://lh3.googleusercontent.com/d/${encodeURIComponent(driveId)}=w400`;
    }
    return /^https?:\/\//i.test(rawUrl) ? rawUrl : "";
}

function normalizeExternalURL(rawUrl) {
    const trimmed = String(rawUrl || "").trim();
    if (!trimmed || /^(no|na|n\/a|none|-|\.+)$/i.test(trimmed)) return "";
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(trimmed)) {
        return "https://" + trimmed;
    }
    return "";
}


function getProfileDecisionKey(profile) {
    const timestamp = getField(profile, ["Timestamp"]);
    const name = getField(profile, ["Full Name", "Name"]).toLowerCase();
    const email = getField(profile, ["Email ID(Institute)", "Email ID", "Email"]).toLowerCase();
    const row = profile && profile._row !== undefined ? String(profile._row) : "";
    return [timestamp || row, name, email].join("|");
}

function loadProfileApprovals() {
    try {
        const raw = localStorage.getItem(PROFILE_APPROVALS_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch (error) {
        return {};
    }
}

function saveProfileApproval(key, status) {
    const approvals = loadProfileApprovals();
    approvals[key] = {
        status,
        updatedAt: new Date().toISOString()
    };
    localStorage.setItem(PROFILE_APPROVALS_STORAGE_KEY, JSON.stringify(approvals));
}

function clearProfileApproval(key) {
    const approvals = loadProfileApprovals();
    if (key in approvals) {
        delete approvals[key];
        localStorage.setItem(PROFILE_APPROVALS_STORAGE_KEY, JSON.stringify(approvals));
    }
}


// ========================================
// LOAD PENDING PROFILES
// ========================================

async function loadPendingProfiles() {
    pendingProfiles.innerHTML =
        "<p>Loading profiles...</p>";

    try {
        const response = await fetch(
            GOOGLE_SHEET_API + "?t=" + Date.now()
        );

        if (!response.ok) {
            throw new Error("Failed to load profiles.");
        }

        const result = await response.json();
        const allRows = Array.isArray(result)
            ? result
            : (Array.isArray(result?.profiles)
                ? result.profiles
                : (Array.isArray(result?.data) ? result.data : []));

        const localApprovals = loadProfileApprovals();

        const profiles = allRows.filter((profile) => {
            const name = getField(profile, ["Full Name", "Name"]);
            const email = getField(profile, ["Email ID(Institute)", "Email ID", "Email"]);
            if (!name && !email) return false;

            const sheetStatus = getField(profile, ["Status"]).toLowerCase();
            const localStatus = (localApprovals[getProfileDecisionKey(profile)]?.status || "").toLowerCase();
            const effectiveStatus = localStatus || sheetStatus;

            return effectiveStatus === "" || effectiveStatus === "pending";
        });

        pendingProfiles.innerHTML = "";

        if (profiles.length === 0) {
            pendingProfiles.innerHTML = `
                <div class="no-members">
                    No pending profiles.
                </div>
            `;
            return;
        }

        profiles.forEach((profile) => {
            createPendingCard(profile);
        });

    } catch (error) {
        console.error(error);

        pendingProfiles.innerHTML = `
            <p>Unable to load profiles.</p>
        `;
    }
}


// ========================================
// CREATE PENDING CARD
// ========================================

function createPendingCard(profile) {
    const card = document.createElement("div");

    card.className = "admin-profile-card";

    const name = getField(profile, ["Full Name", "Name"]) || "Unnamed";
    const role = getField(profile, ["Current role", "Current Role", "Role"]);
    const education = getField(profile, ["Education"]);
    const research = getField(profile, [
        "Research (Currently working on or did in the past)",
        "Research Interests",
        "Research / Interests",
        "Research"
    ]);
    const experience = getField(profile, ["Experience"]);
    const email = getField(profile, ["Email ID(Institute)", "Email ID", "Email"]);
    const rawLinkedin = getField(profile, [
        "Linkedin profile(URL LINK)",
        "LinkedIn Profile",
        "LinkedIn"
    ]);
    const linkedinUrl = normalizeExternalURL(rawLinkedin);
    const rawPhoto = getField(profile, [
        "Upload your current photo",
        "Photo URL",
        "Photo",
        "Profile Photo"
    ]);
    const photoUrl = resolvePhotoURL(rawPhoto);
    const timestamp = getField(profile, ["Timestamp"]);

    card.innerHTML = `
        <div class="admin-card-top">
            ${
                photoUrl
                    ? `<img
                        src="${escapeAttribute(photoUrl)}"
                        alt="${escapeAttribute(name)}"
                        class="admin-profile-photo"
                        referrerpolicy="no-referrer"
                        onerror="this.style.display='none'"
                       >`
                    : ""
            }
            <div class="admin-card-details">
                <h3>${escapeHTML(name)}</h3>

                ${
                    timestamp
                        ? `<p><strong>Submitted:</strong> ${escapeHTML(timestamp)}</p>`
                        : ""
                }

                ${
                    role
                        ? `<p><strong>Current Role:</strong> ${escapeHTML(role)}</p>`
                        : ""
                }

                ${
                    email
                        ? `<p><strong>Email:</strong> ${escapeHTML(email)}</p>`
                        : ""
                }

                ${
                    education
                        ? `<p><strong>Education:</strong> ${escapeHTML(education)}</p>`
                        : ""
                }

                ${
                    research
                        ? `<p><strong>Research:</strong> ${escapeHTML(research)}</p>`
                        : ""
                }

                ${
                    experience
                        ? `<p><strong>Experience:</strong> ${escapeHTML(experience)}</p>`
                        : ""
                }

                ${
                    linkedinUrl
                        ? `<p>
                            <strong>LinkedIn:</strong>
                            <a
                                href="${escapeAttribute(linkedinUrl)}"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                View LinkedIn
                            </a>
                           </p>`
                        : (rawLinkedin
                            ? `<p><strong>LinkedIn:</strong> ${escapeHTML(rawLinkedin)}</p>`
                            : "")
                }
            </div>
        </div>

        <div class="admin-actions">
            <button class="approve-button" type="button">
                Accept
            </button>

            <button class="delete-button" type="button">
                Reject
            </button>
        </div>
    `;

    const approveBtn = card.querySelector(".approve-button");
    const deleteBtn = card.querySelector(".delete-button");
    const decisionKey = getProfileDecisionKey(profile);

    // ACCEPT

    approveBtn.addEventListener("click", () => {
        updateProfile(profile._row, "approve", decisionKey, approveBtn, deleteBtn);
    });

    // REJECT

    deleteBtn.addEventListener("click", () => {
        updateProfile(profile._row, "delete", decisionKey, approveBtn, deleteBtn);
    });

    pendingProfiles.appendChild(card);
}


// ========================================
// ACCEPT / REJECT
// ========================================

async function updateProfile(row, action, decisionKey, approveBtn, deleteBtn) {
    const user = auth.currentUser;

    if (!isAdmin(user)) {
        alert("Unauthorized.");
        return;
    }

    if (
        action !== "approve" &&
        action !== "delete"
    ) {
        alert("Invalid action.");
        return;
    }

    if (
        action === "delete" &&
        !confirm("Reject and delete this profile?")
    ) {
        return;
    }

    if (approveBtn) approveBtn.disabled = true;
    if (deleteBtn) deleteBtn.disabled = true;

    const targetStatus = action === "approve" ? "approved" : "rejected";
    let remoteError = "";

    try {
        const response = await fetch(
            GOOGLE_SHEET_API,
            {
                method: "POST",

                headers: {
                    "Content-Type":
                        "text/plain;charset=utf-8"
                },

                body: JSON.stringify({
                    email: user.email,
                    row: row,
                    action: action
                })
            }
        );

        if (!response.ok) {
            throw new Error("Request failed (" + response.status + ").");
        }

        const result = await response.json();

        if (result && result.success) {
            clearProfileApproval(decisionKey);
            alert(
                action === "approve"
                    ? "Profile accepted! It will now appear on the People page."
                    : "Profile rejected!"
            );
            loadPendingProfiles();
            return;
        }

        remoteError =
            (result && (result.error || result.message)) ||
            "Google Sheet update not authorized.";
    } catch (error) {
        console.error(error);
        remoteError = error && error.message ? error.message : "Network error.";
    }

    // Fallback: persist approval/rejection in localStorage when Apps Script rejects/fails
    saveProfileApproval(decisionKey, targetStatus);

    alert(
        action === "approve"
            ? `Profile accepted! It will now appear on the People page.\n(Saved locally in this browser; Google Sheet returned: ${remoteError})`
            : `Profile rejected! It will stay hidden from the People page.\n(Saved locally in this browser; Google Sheet returned: ${remoteError})`
    );

    loadPendingProfiles();
}


// ========================================
// LOGOUT
// ========================================

document
    .getElementById("logoutButton")
    .addEventListener("click", async () => {
        await signOut(auth);
    });


// ========================================
// ESCAPE HTML
// ========================================

function escapeHTML(value = "") {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}


// ========================================
// ESCAPE ATTRIBUTE
// ========================================

function escapeAttribute(value = "") {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll('"', "&quot;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");
}