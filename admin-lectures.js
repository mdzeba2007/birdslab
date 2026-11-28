
import { auth } from "./firebase2.js";

import {
    signInWithEmailAndPassword
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js";


// =====================================================
// LECTURES ADMIN
// =====================================================

console.log(
    "LECTURES FIREBASE PROJECT:",
    auth.app.options.projectId
);


// =====================================================
// HTML ELEMENTS
// =====================================================

const loginButton =
    document.getElementById("loginBtn");

const message =
    document.getElementById("message");

const emailInput =
    document.getElementById("email");

const passwordInput =
    document.getElementById("password");


// =====================================================
// ADMIN EMAILS
// =====================================================

const ADMIN_EMAILS = [
    "nextgenlab1234@gmail.com",
    "bhivraj.iitd@gmail.com"
];


// =====================================================
// LECTURES EDITABLE GOOGLE SHEET
// =====================================================

const LECTURES_SHEET_URL = "https://docs.google.com/spreadsheets/d/1ueaSx37QqL3lmHIc4LWwJdU1aPocIHyp_0ckXplurCU/edit?gid=0#gid=0";


// =====================================================
// LOGIN
// =====================================================

loginButton.addEventListener(
    "click",
    async function () {

        const email =
            document
                .getElementById("email")
                .value
                .trim()
                .toLowerCase();

        const password =
            document
                .getElementById("password")
                .value;


        // -------------------------------------------------
        // EMPTY FIELDS
        // -------------------------------------------------

        if (
            email === "" ||
            password === ""
        ) {

            message.textContent =
                "Please enter email and password.";

            message.style.color = "red";

            return;
        }


        try {

            message.textContent =
                "Logging in...";

            message.style.color =
                "#555";

            loginButton.disabled = true;


            // -------------------------------------------------
            // FIREBASE LOGIN
            // -------------------------------------------------

            const userCredential =
                await signInWithEmailAndPassword(
                    auth,
                    email,
                    password
                );


            const loggedInEmail =
                (
                    userCredential.user.email || ""
                )
                .toLowerCase();


            console.log(
                "Lectures admin login:",
                loggedInEmail
            );


            // -------------------------------------------------
            // CHECK ADMIN
            // -------------------------------------------------

            const isAdmin =
                ADMIN_EMAILS
                    .map(function (adminEmail) {

                        return adminEmail.toLowerCase();

                    })
                    .includes(
                        loggedInEmail
                    );


            if (!isAdmin) {

                message.textContent =
                    "You are not authorized as a Lectures admin.";

                message.style.color =
                    "red";

                loginButton.disabled =
                    false;

                return;
            }


            // -------------------------------------------------
            // SUCCESS
            // -------------------------------------------------

            if (!LECTURES_SHEET_URL) {
                message.textContent =
                    "Lectures Google Sheet URL is not configured yet in admin-lectures.js.";
                message.style.color = "red";
                loginButton.disabled = false;
                return;
            }

            message.textContent =
                "Login successful! Opening Lectures sheet...";

            message.style.color =
                "green";


            // -------------------------------------------------
            // OPEN GOOGLE SHEET
            // -------------------------------------------------

            setTimeout(
                function () {

                    window.location.href =
                        LECTURES_SHEET_URL;

                },
                700
            );


        } catch (error) {

            console.error(
                "Lectures login error:",
                error.code,
                error.message
            );


            message.textContent =
                "Invalid email or password.";

            message.style.color =
                "red";


            loginButton.disabled =
                false;
        }

    }
);
