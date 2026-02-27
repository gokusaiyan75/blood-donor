// ============================================================
//  BloodLink — donor.js
//  Handles Donor Registration Form → Firebase Firestore
//  ES6 Module | Collection: "donors"
// ============================================================

import { db } from "./firebase-config.js";
import {
    collection,
    addDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.3.1/firebase-firestore.js";

// ── DOM References ───────────────────────────────────────────
const form = document.getElementById("donorForm");
const submitBtn = document.getElementById("submitBtn");
const successMsg = document.getElementById("successMsg");
const errorMsg = document.getElementById("errorMsg");
const spinner = document.getElementById("btnSpinner");
const btnText = document.getElementById("btnText");

// ── Helpers ──────────────────────────────────────────────────

/**
 * Show a dismissible alert element and auto-hide after `ms` milliseconds.
 * @param {HTMLElement} el   - The alert element to show
 * @param {number}      ms   - Auto-hide delay in ms (0 = never)
 */
function showAlert(el, ms = 5000) {
    el.classList.remove("d-none");
    el.classList.add("show-alert");
    if (ms > 0) {
        setTimeout(() => hideAlert(el), ms);
    }
}

function hideAlert(el) {
    el.classList.add("fade-out-alert");
    setTimeout(() => {
        el.classList.add("d-none");
        el.classList.remove("show-alert", "fade-out-alert");
    }, 400);
}

/** Toggle the submit button loading state */
function setLoading(loading) {
    submitBtn.disabled = loading;
    spinner.classList.toggle("d-none", !loading);
    btnText.textContent = loading ? "Registering…" : "Register as Donor";
}

/** Basic client-side validation — returns true if all fields are valid */
function validateForm(data) {
    const phoneRegex = /^[6-9]\d{9}$/;          // Indian mobile format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!data.fullName || data.fullName.trim().length < 3) {
        showError("Full name must be at least 3 characters.");
        return false;
    }
    if (!emailRegex.test(data.email)) {
        showError("Please enter a valid email address.");
        return false;
    }
    if (!phoneRegex.test(data.phone)) {
        showError("Enter a valid 10-digit Indian mobile number.");
        return false;
    }
    if (!data.bloodGroup) {
        showError("Please select your blood group.");
        return false;
    }
    if (!data.city || data.city.trim().length < 2) {
        showError("Please enter your city.");
        return false;
    }
    if (!data.state) {
        showError("Please select your state.");
        return false;
    }
    if (!data.age || data.age < 18 || data.age > 65) {
        showError("Donor age must be between 18 and 65.");
        return false;
    }
    return true;
}

function showError(msg) {
    errorMsg.querySelector(".alert-message").textContent = msg;
    showAlert(errorMsg, 5000);
}

// ── Form Submission ────────────────────────────────────────────
form.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideAlert(successMsg);
    hideAlert(errorMsg);

    // Collect form data
    const data = {
        fullName: form.fullName.value.trim(),
        email: form.email.value.trim().toLowerCase(),
        phone: form.phone.value.trim(),
        bloodGroup: form.bloodGroup.value,
        city: form.city.value.trim(),
        state: form.state.value,
        age: parseInt(form.age.value, 10),
        gender: form.gender.value,
        lastDonated: form.lastDonated.value || null,
        available: form.available.checked,
        message: form.donorMessage.value.trim() || null,
    };

    // Validate
    if (!validateForm(data)) return;

    setLoading(true);

    try {
        // Add donor document to Firestore "donors" collection
        const docRef = await addDoc(collection(db, "donors"), {
            ...data,
            createdAt: serverTimestamp(),   // server-side UTC timestamp
            status: "active",               // default status
        });

        console.log("Donor registered with ID:", docRef.id);

        // Show success
        showAlert(successMsg, 8000);
        form.reset();

        // Scroll to success message
        successMsg.scrollIntoView({ behavior: "smooth", block: "center" });

    } catch (err) {
        console.error("Firestore error:", err);
        showError("Registration failed. Please check your connection and try again.");
    } finally {
        setLoading(false);
    }
});

// ── Real-time phone formatter ──────────────────────────────────
document.getElementById("phone").addEventListener("input", function () {
    this.value = this.value.replace(/[^0-9]/g, "").slice(0, 10);
});

// ── Age range validation display ──────────────────────────────
document.getElementById("age").addEventListener("input", function () {
    const val = parseInt(this.value, 10);
    const hint = document.getElementById("ageHint");
    if (val < 18) {
        hint.textContent = "Minimum donor age is 18.";
        hint.classList.add("text-danger");
    } else if (val > 65) {
        hint.textContent = "Maximum donor age is 65.";
        hint.classList.add("text-danger");
    } else {
        hint.textContent = "Age is eligible for donation.";
        hint.classList.remove("text-danger");
        hint.classList.add("text-success");
    }
});
