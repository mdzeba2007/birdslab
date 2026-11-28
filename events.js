import {
    EVENTS_API,
    REGISTRATIONS_STORAGE_KEY,
    ADMIN_NOTIFICATION_EMAIL,
    resolveEventPoster,
    loadSynchronizedEvents
} from "./events-store.js";

// Current State
let allLoadedEvents = [];
let activeSectionTab = "all";
let activeCategoryFilter = "all";
let currentSearchQuery = "";

// ============================================================
// LOAD EVENTS CONTROLLER
// ============================================================

async function loadEvents() {
    const upcomingGrid = document.getElementById("upcomingEventsGrid");
    const pastGrid = document.getElementById("pastEventsGrid");

    if (upcomingGrid) {
        upcomingGrid.innerHTML = `
            <div class="events-loading-spinner">
                <i class="fa-solid fa-spinner fa-spin"></i>
                <p>Loading upcoming events...</p>
            </div>
        `;
    }

    if (pastGrid) {
        pastGrid.innerHTML = `
            <div class="events-loading-spinner">
                <i class="fa-solid fa-spinner fa-spin"></i>
                <p>Loading past activities...</p>
            </div>
        `;
    }

    const { events: syncedEvents, calendarEvents } = await loadSynchronizedEvents();
    allLoadedEvents = syncedEvents;
    events = calendarEvents;

    console.log("TOTAL EVENTS LOADED (SYNCHRONIZED):", allLoadedEvents.length);

    // Render separated upcoming and past events
    renderOrganizedEvents();

    // Initialize interactive tabs, search, and category pills
    setupInteractiveControls();

    // Initialize poster lightbox modal
    setupPosterLightboxModal();

    // Initialize course & event registration modal
    setupEventRegistrationModal();

    // Render calendar
    if (monthYear && daysContainer) {
        generateCalendar();
    }
}

// ============================================================
// RENDER ORGANIZED UPCOMING & PAST EVENTS
// ============================================================

function renderOrganizedEvents() {
    const upcomingGrid = document.getElementById("upcomingEventsGrid");
    const pastGrid = document.getElementById("pastEventsGrid");
    const upcomingSection = document.getElementById("upcomingSection");
    const pastSection = document.getElementById("pastSection");

    const tabCountAll = document.getElementById("tabCountAll");
    const tabCountUpcoming = document.getElementById("tabCountUpcoming");
    const tabCountPast = document.getElementById("tabCountPast");
    const upcomingCountBadge = document.getElementById("upcomingCountBadge");
    const pastCountBadge = document.getElementById("pastCountBadge");

    if (!upcomingGrid || !pastGrid) return;

    // Filter events based on active category and search query
    const filteredEvents = allLoadedEvents.filter(function (event) {
        // Category filter
        const category = String(event.Type || "event").trim().toLowerCase();
        if (activeCategoryFilter !== "all") {
            const matchesCategory =
                category.includes(activeCategoryFilter) ||
                (activeCategoryFilter === "guest lecture" && category.includes("lecture"));
            if (!matchesCategory) {
                return false;
            }
        }

        // Search query
        if (currentSearchQuery) {
            const title = String(event.Title || "").toLowerCase();
            const desc = String(event.Description || "").toLowerCase();
            const loc = String(event.Location || "").toLowerCase();
            const date = String(event.Date || "").toLowerCase();
            const type = String(event.Type || "").toLowerCase();

            const matches =
                title.includes(currentSearchQuery) ||
                desc.includes(currentSearchQuery) ||
                loc.includes(currentSearchQuery) ||
                date.includes(currentSearchQuery) ||
                type.includes(currentSearchQuery);

            if (!matches) return false;
        }

        return true;
    });

    // Separate into Upcoming and Past arrays
    const upcomingEvents = filteredEvents.filter(function (event) {
        return String(event.Status || "").trim().toLowerCase() === "upcoming";
    });

    const pastEvents = filteredEvents.filter(function (event) {
        return String(event.Status || "").trim().toLowerCase() === "past";
    });

    // Update Counts
    const totalCount = allLoadedEvents.length;
    const totalUpcoming = allLoadedEvents.filter(e => String(e.Status || "").toLowerCase() === "upcoming").length;
    const totalPast = allLoadedEvents.filter(e => String(e.Status || "").toLowerCase() === "past").length;

    if (tabCountAll) tabCountAll.textContent = totalCount;
    if (tabCountUpcoming) tabCountUpcoming.textContent = totalUpcoming;
    if (tabCountPast) tabCountPast.textContent = totalPast;

    if (upcomingCountBadge) upcomingCountBadge.textContent = `${upcomingEvents.length} Event${upcomingEvents.length === 1 ? "" : "s"}`;
    if (pastCountBadge) pastCountBadge.textContent = `${pastEvents.length} Event${pastEvents.length === 1 ? "" : "s"}`;

    // Visibility based on active Section Tab
    if (upcomingSection && pastSection) {
        if (activeSectionTab === "upcoming") {
            upcomingSection.style.display = "block";
            pastSection.style.display = "none";
        } else if (activeSectionTab === "past") {
            upcomingSection.style.display = "none";
            pastSection.style.display = "block";
        } else {
            upcomingSection.style.display = "block";
            pastSection.style.display = "block";
        }
    }

    // Render Upcoming Grid
    upcomingGrid.innerHTML = "";
    if (upcomingEvents.length === 0) {
        upcomingGrid.innerHTML = `
            <div class="empty-events-state">
                <i class="fa-regular fa-calendar-check"></i>
                <h3>No Upcoming Events</h3>
                <p>There are no upcoming events matching your criteria right now. Check back soon for announcements or explore our past activities archive below.</p>
            </div>
        `;
    } else {
        upcomingEvents.forEach(function (event, i) {
            upcomingGrid.appendChild(createEventCard(event, true, i));
        });
    }

    // Render Past Grid
    pastGrid.innerHTML = "";
    if (pastEvents.length === 0) {
        pastGrid.innerHTML = `
            <div class="empty-events-state">
                <i class="fa-solid fa-box-archive"></i>
                <h3>No Past Events Found</h3>
                <p>No past events match the current filter or search criteria.</p>
            </div>
        `;
    } else {
        pastEvents.forEach(function (event, i) {
            pastGrid.appendChild(createEventCard(event, false, i));
        });
    }

    // Attach registration modal handlers to newly rendered cards
    setupEventRegistrationModal();
}

// ============================================================
// CREATE EVENT CARD (HIGH-CLARITY DISPLAY & VIEWING)
// ============================================================

function createEventCard(event, isUpcoming, index) {
    const card = document.createElement("div");
    card.className = "event-card";

    const category = String(event.Type || "event").trim().toLowerCase();
    card.setAttribute("data-category", category);

    // Resolved distinct poster
    const posterUrl = resolveEventPoster(event, index);

    // 1. CLEAR POSTER FLYER BANNER (object-fit: contain ensures NO cropping)
    const posterHtml = `
        <div class="event-poster-wrapper" data-poster-src="${escapeAttr(posterUrl)}" data-poster-title="${escapeAttr(event.Title || 'Event Poster')}" title="Click to view full flyer clearly">
            <img
                src="${escapeAttr(posterUrl)}"
                alt="${escapeAttr(event.Title || 'Event Poster Flyer')}"
                class="event-poster-image"
                loading="lazy"
                onerror="this.onerror=null; this.src='Symmetrical Campus Roundabout Panorama.png';"
            >
            <div class="event-poster-overlay">
                <span class="poster-zoom-btn">
                    <i class="fa-solid fa-magnifying-glass-plus"></i> View Full Poster
                </span>
            </div>
        </div>
    `;

    // 2. METADATA ROW
    const typeLabel = event.Type || "Event";
    const statusLabel = isUpcoming ? "Upcoming" : "Past Activity";
    const statusClass = isUpcoming ? "upcoming" : "past";

    // 3. REGISTRATION & FULL POSTER ACTION BUTTONS
    const registrationLink = String(event["Registration Link"] || "").trim();
    let actionButtonsHtml = "";

    // For any upcoming event (or any event with an active registration link), show the interactive Register Now button
    const isGenericLink =
        registrationLink === "https://docs.google.com/forms" ||
        registrationLink === "https://docs.google.com/forms/" ||
        registrationLink === "https://docs.google.com/forms/u/0" ||
        registrationLink === "https://docs.google.com/forms/u/0/";
    const customLink = isGenericLink ? "" : registrationLink;

    if (isUpcoming || customLink !== "") {
        actionButtonsHtml += `
            <button
                type="button"
                class="event-register-btn"
                data-event-id="${escapeAttr(event.id || '')}"
                data-event-title="${escapeAttr(event.Title || 'Lab Course / Event')}"
                data-event-type="${escapeAttr(typeLabel)}"
                data-event-date="${escapeAttr(event.Date || '')}"
                data-event-location="${escapeAttr(event.Location || '')}"
                data-custom-link="${escapeAttr(customLink)}"
                title="Register for ${escapeAttr(event.Title || 'this course/event')}"
            >
                <i class="fa-solid fa-graduation-cap"></i> Register Now <i class="fa-solid fa-arrow-right"></i>
            </button>
        `;
    }

    // Direct button on every card to view full flyer clearly
    actionButtonsHtml += `
        <button
            type="button"
            class="event-view-poster-btn"
            data-poster-src="${escapeAttr(posterUrl)}"
            data-poster-title="${escapeAttr(event.Title || 'Event Poster')}"
            data-poster-type="${escapeAttr(typeLabel)}"
            title="Inspect poster at high resolution"
        >
            <i class="fa-solid fa-expand"></i> View Flyer Full Size
        </button>
    `;

    // Card Inner HTML
    card.innerHTML = `
        ${posterHtml}

        <div class="event-card-body">

            <div class="event-top">
                <span class="event-type">${escapeHtml(typeLabel)}</span>
                <span class="event-status ${statusClass}">
                    <i class="fa-solid ${isUpcoming ? 'fa-circle-dot' : 'fa-clock-rotate-left'}"></i>
                    ${escapeHtml(statusLabel)}
                </span>
            </div>

            <h2 class="event-title">${escapeHtml(event.Title || "Untitled Event")}</h2>

            <div class="event-info">
                <p>
                    <i class="fa-regular fa-calendar"></i>
                    <span>${escapeHtml(event.Date || "Date to be announced")}</span>
                </p>
                ${event.Time ? `
                <p>
                    <i class="fa-regular fa-clock"></i>
                    <span>${escapeHtml(event.Time)}</span>
                </p>` : ""}
                <p>
                    <i class="fa-solid fa-location-dot"></i>
                    <span>${escapeHtml(event.Location || "SAIDE, IIT Jodhpur")}</span>
                </p>
            </div>

            <p class="event-description">${escapeHtml(event.Description || "")}</p>

            <div class="event-actions-bar">${actionButtonsHtml}</div>

        </div>
    `;

    // Hook click on poster wrapper
    const posterWrap = card.querySelector(".event-poster-wrapper");
    if (posterWrap) {
        posterWrap.addEventListener("click", function () {
            openPosterModal(posterUrl, event.Title, typeLabel, event.Date);
        });
    }

    // Hook click on "View Flyer Full Size" button
    const flyerBtn = card.querySelector(".event-view-poster-btn");
    if (flyerBtn) {
        flyerBtn.addEventListener("click", function (e) {
            e.stopPropagation();
            openPosterModal(posterUrl, event.Title, typeLabel, event.Date);
        });
    }

    return card;
}

function escapeHtml(str) {
    if (!str) return "";
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function escapeAttr(str) {
    if (!str) return "";
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// ============================================================
// INTERACTIVE CONTROLS (TABS, SEARCH, CATEGORY PILLS)
// ============================================================

function setupInteractiveControls() {
    // 1. Status Section Tabs
    const statusTabBtns = document.querySelectorAll(".status-tab-btn");
    statusTabBtns.forEach(function (btn) {
        btn.onclick = function () {
            statusTabBtns.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            activeSectionTab = btn.getAttribute("data-tab") || "all";
            renderOrganizedEvents();
        };
    });

    // 2. Category Pills
    const catPillBtns = document.querySelectorAll(".cat-pill-btn");
    catPillBtns.forEach(function (btn) {
        btn.onclick = function () {
            catPillBtns.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            activeCategoryFilter = (btn.getAttribute("data-cat") || "all").toLowerCase();
            renderOrganizedEvents();
        };
    });

    // 3. Search Bar
    const searchInput = document.getElementById("eventSearchInput");
    const clearBtn = document.getElementById("clearSearchBtn");

    if (searchInput) {
        searchInput.oninput = function () {
            currentSearchQuery = searchInput.value.trim().toLowerCase();
            if (clearBtn) {
                clearBtn.style.display = currentSearchQuery ? "block" : "none";
            }
            renderOrganizedEvents();
        };
    }

    if (clearBtn && searchInput) {
        clearBtn.onclick = function () {
            searchInput.value = "";
            currentSearchQuery = "";
            clearBtn.style.display = "none";
            renderOrganizedEvents();
        };
    }
}

// ============================================================
// POSTER LIGHTBOX MODAL (WITH ZOOM & FULL RES NEW TAB)
// ============================================================

let isModalZoomed = false;

function setupPosterLightboxModal() {
    const modal = document.getElementById("eventPosterModal");
    const closeBtn = document.getElementById("closeEventModalBtn");
    const modalImg = document.getElementById("modalPosterImg");
    const zoomBtn = document.getElementById("modalZoomBtn");

    if (closeBtn && modal) {
        closeBtn.onclick = function () {
            closePosterModal();
        };
    }

    if (modal) {
        modal.onclick = function (e) {
            // Close when clicking backdrop outside inner modal
            if (e.target === modal) {
                closePosterModal();
            }
        };
    }

    // Toggle 100% Zoom when clicking the image
    if (modalImg) {
        modalImg.onclick = function () {
            toggleModalZoom();
        };
    }

    // Toggle Zoom button
    if (zoomBtn) {
        zoomBtn.onclick = function () {
            toggleModalZoom();
        };
    }

    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") {
            closePosterModal();
        }
    });
}

function toggleModalZoom() {
    const modalImg = document.getElementById("modalPosterImg");
    const zoomText = document.getElementById("modalZoomBtnText");

    if (!modalImg) return;

    isModalZoomed = !isModalZoomed;

    if (isModalZoomed) {
        modalImg.classList.add("zoomed");
        if (zoomText) zoomText.textContent = "Fit to Screen";
    } else {
        modalImg.classList.remove("zoomed");
        if (zoomText) zoomText.textContent = "Zoom 100%";
    }
}

function openPosterModal(src, title, typeLabel, date) {
    const modal = document.getElementById("eventPosterModal");
    const modalImg = document.getElementById("modalPosterImg");
    const modalTitle = document.getElementById("modalEventTitle");
    const modalSubtitle = document.getElementById("modalEventSubtitle");
    const modalTypeBadge = document.getElementById("modalEventTypeBadge");
    const newTabBtn = document.getElementById("modalNewTabBtn");
    const downloadBtn = document.getElementById("modalDownloadBtn");
    const zoomText = document.getElementById("modalZoomBtnText");

    if (!modal || !modalImg) return;

    // Reset zoom state
    isModalZoomed = false;
    modalImg.classList.remove("zoomed");
    if (zoomText) zoomText.textContent = "Zoom 100%";

    modalImg.onerror = function () {
        this.onerror = null;
        this.src = "Symmetrical Campus Roundabout Panorama.png";
    };

    modalImg.src = src;

    if (modalTitle) modalTitle.textContent = title || "Event Poster Flyer";
    if (modalTypeBadge) modalTypeBadge.textContent = typeLabel || "Event Poster";
    if (modalSubtitle) modalSubtitle.textContent = date ? `Scheduled: ${date} • Click picture to toggle 100% full scale` : "Click picture to toggle 100% full scale";

    // Direct link to view full resolution image in separate browser tab
    if (newTabBtn) {
        newTabBtn.href = src;
    }

    // Direct download link
    if (downloadBtn) {
        downloadBtn.href = src;
        const filename = (title || "event_poster").toLowerCase().replace(/[^a-z0-9]/g, "_") + ".jpg";
        downloadBtn.setAttribute("download", filename);
    }

    modal.classList.add("active");
    document.body.style.overflow = "hidden";
}

function closePosterModal() {
    const modal = document.getElementById("eventPosterModal");
    if (!modal) return;
    modal.classList.remove("active");
    document.body.style.overflow = "";

    const modalImg = document.getElementById("modalPosterImg");
    if (modalImg) modalImg.classList.remove("zoomed");
}

// ============================================================
// EVENT & COURSE REGISTRATION CONTROLLER
// ============================================================

function setupEventRegistrationModal() {
    const modal = document.getElementById("eventRegistrationModal");
    const form = document.getElementById("eventRegistrationForm");
    const formView = document.getElementById("regFormView");
    const successView = document.getElementById("regSuccessView");
    const closeBtn = document.getElementById("closeRegModalBtn");
    const cancelBtn = document.getElementById("cancelRegBtn");
    const doneBtn = document.getElementById("doneRegBtn");

    if (!modal) return;

    // Attach click listener to all Register Now buttons on event cards
    const registerButtons = document.querySelectorAll(".event-register-btn");
    registerButtons.forEach(function (btn) {
        if (btn.dataset.regAttached === "true") return;
        btn.dataset.regAttached = "true";

        btn.addEventListener("click", function (e) {
            e.preventDefault();
            const eventId = btn.getAttribute("data-event-id") || "";
            const eventTitle = btn.getAttribute("data-event-title") || "Lab Course / Event";
            const eventType = btn.getAttribute("data-event-type") || "Course";
            const eventDate = btn.getAttribute("data-event-date") || "Upcoming Schedule";
            const eventLocation = btn.getAttribute("data-event-location") || "IIT Jodhpur Permanent Campus";
            const customLink = btn.getAttribute("data-custom-link") || "";

            // If a specific, valid non-generic Google Form URL was configured with /d/e/, open that directly
            if (customLink && customLink.includes("docs.google.com/forms/d/e/")) {
                window.open(customLink, "_blank", "noopener,noreferrer");
                return;
            }

            openRegistrationModal({
                id: eventId,
                title: eventTitle,
                type: eventType,
                date: eventDate,
                location: eventLocation
            });
        });
    });

    // Close Modal Listeners
    if (closeBtn) closeBtn.onclick = closeRegistrationModal;
    if (cancelBtn) cancelBtn.onclick = closeRegistrationModal;
    if (doneBtn) doneBtn.onclick = closeRegistrationModal;

    modal.onclick = function (e) {
        if (e.target === modal) {
            closeRegistrationModal();
        }
    };

    if (!document.body.dataset.regKeyAttached) {
        document.body.dataset.regKeyAttached = "true";
        document.addEventListener("keydown", function (e) {
            if (e.key === "Escape" && modal.style.display !== "none") {
                closeRegistrationModal();
            }
        });
    }

    // Handle Form Submission
    if (form && !form.dataset.listenerAttached) {
        form.dataset.listenerAttached = "true";
        form.addEventListener("submit", function (e) {
            e.preventDefault();

            const fullName = (document.getElementById("regFullName")?.value || "").trim();
            const rollNumber = (document.getElementById("regRollNumber")?.value || "").trim();
            const email = (document.getElementById("regEmail")?.value || "").trim();
            const qualification = (document.getElementById("regQualification")?.value || "").trim();
            const institution = (document.getElementById("regInstitution")?.value || "").trim();
            const phone = (document.getElementById("regPhone")?.value || "").trim();
            const eventTitle = (document.getElementById("regFormEventTitle")?.value || "").trim();
            const eventId = (document.getElementById("regEventId")?.value || "").trim();

            if (!fullName || !rollNumber || !email || !qualification) {
                alert("Please fill in all required fields: Full Name, Student Roll Number, Gmail, and Educational Qualifications.");
                return;
            }

            const timestamp = new Date().toISOString();
            const dateFormatted = new Date().toLocaleString("en-US", {
                dateStyle: "medium",
                timeStyle: "short"
            });

            const registrationRecord = {
                id: "reg_" + Date.now() + "_" + Math.random().toString(36).substring(2, 7),
                eventId: eventId,
                eventTitle: eventTitle,
                fullName: fullName,
                rollNumber: rollNumber,
                email: email,
                qualification: qualification,
                institution: institution || "IIT Jodhpur / Affiliated",
                phone: phone || "Not Provided",
                timestamp: timestamp,
                dateFormatted: dateFormatted,
                targetAdmin: ADMIN_NOTIFICATION_EMAIL
            };

            // 1. Save to local storage for instant dashboard viewing, backup & persistence
            try {
                const existing = JSON.parse(localStorage.getItem(REGISTRATIONS_STORAGE_KEY) || "[]");
                existing.unshift(registrationRecord);
                localStorage.setItem(REGISTRATIONS_STORAGE_KEY, JSON.stringify(existing));
            } catch (err) {
                console.warn("Storage save error:", err);
            }

            // 2. Dispatch background request to Google Apps Script / Webhook
            try {
                fetch(EVENTS_API, {
                    method: "POST",
                    mode: "no-cors",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        action: "event_registration",
                        ...registrationRecord
                    })
                }).catch(() => {});
            } catch (err) {}

            // 3. Prepare formatted mailto link addressed to nextgenlab1234@gmail.com
            const emailSubject = encodeURIComponent(`[BIRD Lab Event Registration] ${eventTitle} - ${fullName} (${rollNumber})`);
            const emailBody = encodeURIComponent(
`BIRD LAB COURSE & EVENT REGISTRATION RECEIPT
=====================================================
Course / Event: ${eventTitle}
Participant Full Name: ${fullName}
Student Roll Number / College ID: ${rollNumber}
Gmail / Email: ${email}
Educational Qualifications: ${qualification}
Institution / College: ${institution || 'Not Provided'}
Contact Phone / WhatsApp: ${phone || 'Not Provided'}
Submitted At: ${dateFormatted}
Routing Recipient: ${ADMIN_NOTIFICATION_EMAIL}
=====================================================`
            );
            const mailtoUrl = `mailto:${ADMIN_NOTIFICATION_EMAIL}?subject=${emailSubject}&body=${emailBody}`;

            // 4. Populate Success Receipt View
            const receiptTitle = document.getElementById("receiptEventTitle");
            const receiptName = document.getElementById("receiptName");
            const receiptRoll = document.getElementById("receiptRoll");
            const receiptEmail = document.getElementById("receiptEmail");
            const receiptQual = document.getElementById("receiptQual");
            const mailtoBtn = document.getElementById("receiptMailtoBtn");

            if (receiptTitle) receiptTitle.textContent = eventTitle;
            if (receiptName) receiptName.textContent = fullName;
            if (receiptRoll) receiptRoll.textContent = rollNumber;
            if (receiptEmail) receiptEmail.textContent = email;
            if (receiptQual) receiptQual.textContent = qualification;
            if (mailtoBtn) mailtoBtn.href = mailtoUrl;

            // Switch from Form to Success view
            if (formView) formView.style.display = "none";
            if (successView) successView.style.display = "block";
        });
    }
}

function openRegistrationModal(eventInfo) {
    const modal = document.getElementById("eventRegistrationModal");
    const formView = document.getElementById("regFormView");
    const successView = document.getElementById("regSuccessView");
    const form = document.getElementById("eventRegistrationForm");

    const badge = document.getElementById("regCourseTypeBadge");
    const title = document.getElementById("regCourseTitle");
    const date = document.getElementById("regCourseDate");
    const loc = document.getElementById("regCourseLocation");
    const hiddenTitle = document.getElementById("regFormEventTitle");
    const hiddenId = document.getElementById("regEventId");

    if (!modal) return;

    if (badge) badge.textContent = eventInfo.type || "Course";
    if (title) title.textContent = eventInfo.title || "Lab Course / Event";
    if (date) date.textContent = eventInfo.date || "Scheduled Program";
    if (loc) loc.textContent = eventInfo.location || "IIT Jodhpur";
    if (hiddenTitle) hiddenTitle.value = eventInfo.title || "";
    if (hiddenId) hiddenId.value = eventInfo.id || "";

    // Reset inputs
    if (form) form.reset();
    if (hiddenTitle) hiddenTitle.value = eventInfo.title || "";
    if (hiddenId) hiddenId.value = eventInfo.id || "";

    // Show form view, hide success view
    if (formView) formView.style.display = "block";
    if (successView) successView.style.display = "none";

    modal.style.display = "flex";
    document.body.style.overflow = "hidden";
}

function closeRegistrationModal() {
    const modal = document.getElementById("eventRegistrationModal");
    if (!modal) return;
    modal.style.display = "none";
    document.body.style.overflow = "";
}

// ============================================================
// INITIALIZE & FIREBASE CALENDAR
// ============================================================

const monthYear = document.getElementById("month-year");
const daysContainer = document.getElementById("days");

const prevButton = document.getElementById("prev");
const nextButton = document.getElementById("next");

const eventInfo = document.getElementById("event-info");


let currentDate = new Date();


// Store calendar events (populated by loadSynchronizedEvents)
let events = [];


// GENERATE CALENDAR
function generateCalendar() {

    if (!monthYear || !daysContainer) return;

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const firstDay =
        new Date(year, month, 1).getDay();

    const totalDays =
        new Date(year, month + 1, 0).getDate();


    const monthName =
        currentDate.toLocaleString("default", {
            month: "long"
        });


    monthYear.textContent =
        `${monthName} ${year}`;


    daysContainer.innerHTML = "";


    // Empty spaces
    for (let i = 0; i < firstDay; i++) {

        const emptyDay =
            document.createElement("div");

        emptyDay.classList.add("empty");

        daysContainer.appendChild(emptyDay);
    }


    // Dates
    for (let day = 1; day <= totalDays; day++) {

        const dateElement =
            document.createElement("div");

        dateElement.classList.add("date");


        const monthNumber =
            String(month + 1).padStart(2, "0");

        const dayNumber =
            String(day).padStart(2, "0");


        const dateString =
            `${year}-${monthNumber}-${dayNumber}`;


        dateElement.textContent = day;


        // Check Firebase event
        const eventExists =
            events.some(function (event) {

                return event.date === dateString;

            });


        // Add red dot
        if (eventExists) {

            const dot =
                document.createElement("span");

            dot.classList.add("event-dot");

            dateElement.appendChild(dot);
        }


        // Click date
        dateElement.addEventListener("click", function () {

            showEvent(dateString);

        });


        // Highlight today
        const today = new Date();

        if (
            day === today.getDate() &&
            month === today.getMonth() &&
            year === today.getFullYear()
        ) {

            dateElement.classList.add("today");

        }


        daysContainer.appendChild(dateElement);
    }
}


// SHOW EVENT
function showEvent(dateString) {

    if (!eventInfo) return;

    const event =
        events.find(function (event) {

            return event.date === dateString;

        });


    if (!event) {

        eventInfo.innerHTML =
            "<p>No event on this date.</p>";

        return;
    }


    eventInfo.innerHTML = `

        <h3>${escapeHtml(event.title || "")}</h3>

        <p>📅 ${escapeHtml(event.date || "")}</p>

        <p>🕒 ${escapeHtml(event.time || "Time not specified")}</p>

        <p>📍 ${escapeHtml(event.location || "Location not specified")}</p>

        <p>${escapeHtml(event.info || "")}</p>

        <button id="show-more" type="button">
            Show more
        </button>

    `;


    // Show more button
    const showMoreBtn = document.getElementById("show-more");
    if (showMoreBtn) {
        showMoreBtn.addEventListener("click", function () {

            alert(
                `Title: ${event.title || ""}\n\n` +
                `Date: ${event.date || ""}\n` +
                `Time: ${event.time || "Time not specified"}\n` +
                `Location: ${event.location || "Location not specified"}\n\n` +
                `Information: ${event.info || ""}`
            );

        });
    }

}


// PREVIOUS MONTH
if (prevButton) {
    prevButton.addEventListener("click", function () {

        currentDate.setMonth(
            currentDate.getMonth() - 1
        );

        generateCalendar();

    });
}


// NEXT MONTH
if (nextButton) {
    nextButton.addEventListener("click", function () {

        currentDate.setMonth(
            currentDate.getMonth() + 1
        );

        generateCalendar();

    });
}


// START
function initEventsPage() {
    loadEvents();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initEventsPage);
} else {
    initEventsPage();
}