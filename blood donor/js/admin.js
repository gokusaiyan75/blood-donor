// ============================================================
//  BloodLink — admin.js
//  Admin Dashboard Logic
//  Features: Firebase Auth Login | Donor Management |
//            Blood Bank Management | Dummy Data Seeder
//  ES6 Module
// ============================================================

import { db, auth } from "./firebase-config.js";

import {
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.3.1/firebase-auth.js";

import {
    collection,
    getDocs,
    addDoc,
    deleteDoc,
    doc,
    serverTimestamp,
    query,
    orderBy,
    writeBatch,
    getDoc
} from "https://www.gstatic.com/firebasejs/11.3.1/firebase-firestore.js";

// ─────────────────────────────────────────────────────────────
//  DOM REFERENCES
// ─────────────────────────────────────────────────────────────
const loginScreen = document.getElementById("loginScreen");
const adminDashboard = document.getElementById("adminDashboard");
const loginForm = document.getElementById("loginForm");
const loginBtn = document.getElementById("loginBtn");
const loginBtnText = document.getElementById("loginBtnText");
const loginSpinner = document.getElementById("loginSpinner");
const loginError = document.getElementById("loginError");
const loginErrorMsg = document.getElementById("loginErrorMsg");
const logoutBtn = document.getElementById("logoutBtn");
const adminEmail = document.getElementById("adminEmail");

// Donors
const donorTableBody = document.getElementById("donorTableBody");
const donorCount = document.getElementById("donorCount");
const donorSearch = document.getElementById("donorSearch");
const refreshDonors = document.getElementById("refreshDonors");

// Blood Banks
const bankTableBody = document.getElementById("bankTableBody");
const bankCount = document.getElementById("bankCount");
const addBankForm = document.getElementById("addBankForm");
const addBankBtn = document.getElementById("addBankBtn");
const addBankBtnText = document.getElementById("addBankBtnText");
const addBankSpinner = document.getElementById("addBankSpinner");
const bankFormMsg = document.getElementById("bankFormMsg");
const seedBanksBtn = document.getElementById("seedBanksBtn");

// Stats
const statDonors = document.getElementById("statDonors");
const statBanks = document.getElementById("statBanks");
const statUnits = document.getElementById("statUnits");
const statCities = document.getElementById("statCities");

// Toast
const toastEl = document.getElementById("adminToast");
const toastMsg = document.getElementById("toastMsg");
const toastIcon = document.getElementById("toastIcon");
let bsToast;

// Delete confirm modal
const confirmModal = document.getElementById("confirmModal");
const confirmTitle = document.getElementById("confirmTitle");
const confirmMessage = document.getElementById("confirmMessage");
const confirmAction = document.getElementById("confirmAction");
let bsConfirmModal;
let pendingDelete = null; // { type: 'donor'|'bank', id, name }

// ─────────────────────────────────────────────────────────────
//  CACHED DATA (in-memory for filtering)
// ─────────────────────────────────────────────────────────────
let allDonors = [];
let allBanks = [];

// ─────────────────────────────────────────────────────────────
//  TOAST HELPER
// ─────────────────────────────────────────────────────────────
function showToast(message, type = "success") {
    if (!bsToast) bsToast = new bootstrap.Toast(toastEl, { delay: 3500 });
    toastMsg.textContent = message;
    toastIcon.className = type === "success"
        ? "bi bi-check-circle-fill text-success me-2"
        : "bi bi-exclamation-circle-fill text-danger me-2";
    bsToast.show();
}

// ─────────────────────────────────────────────────────────────
//  HTML ESCAPE
// ─────────────────────────────────────────────────────────────
function esc(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

// ─────────────────────────────────────────────────────────────
//  AUTH STATE
// ─────────────────────────────────────────────────────────────
onAuthStateChanged(auth, (user) => {
    if (user) {
        showDashboard(user);
    } else {
        showLogin();
    }
});

function showLogin() {
    loginScreen.classList.remove("d-none");
    adminDashboard.classList.add("d-none");
}

function showDashboard(user) {
    loginScreen.classList.add("d-none");
    adminDashboard.classList.remove("d-none");
    if (adminEmail) adminEmail.textContent = user.email;
    loadDonors();
    loadBanks();
}

// ─────────────────────────────────────────────────────────────
//  LOGIN
// ─────────────────────────────────────────────────────────────
loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("adminEmailInput").value.trim();
    const password = document.getElementById("adminPassword").value;
    loginError.classList.add("d-none");
    loginBtn.disabled = true;
    loginSpinner.classList.remove("d-none");
    loginBtnText.textContent = "Logging in…";

    try {
        await signInWithEmailAndPassword(auth, email, password);
        // onAuthStateChanged handles the rest
    } catch (err) {
        console.error("Login error:", err);
        loginErrorMsg.textContent = friendlyAuthError(err.code);
        loginError.classList.remove("d-none");
        loginBtn.disabled = false;
        loginSpinner.classList.add("d-none");
        loginBtnText.textContent = "Login to Admin Panel";
    }
});

function friendlyAuthError(code) {
    const map = {
        "auth/invalid-email": "Invalid email address format.",
        "auth/user-not-found": "No admin account found with this email.",
        "auth/wrong-password": "Incorrect password. Please try again.",
        "auth/invalid-credential": "Invalid credentials. Check your email and password.",
        "auth/too-many-requests": "Too many attempts. Please wait a few minutes.",
        "auth/network-request-failed": "Network error. Check your internet connection.",
    };
    return map[code] || "Login failed. Please try again.";
}

// ─────────────────────────────────────────────────────────────
//  LOGOUT
// ─────────────────────────────────────────────────────────────
logoutBtn.addEventListener("click", async () => {
    await signOut(auth);
    showToast("Logged out successfully.", "success");
});

// ─────────────────────────────────────────────────────────────
//  LOAD DONORS
// ─────────────────────────────────────────────────────────────
async function loadDonors() {
    donorTableBody.innerHTML = `
    <tr><td colspan="7" class="text-center py-4">
      <div class="spinner-border text-danger spinner-border-sm me-2"></div> Loading donors…
    </td></tr>`;

    try {
        const snap = await getDocs(query(collection(db, "donors"), orderBy("createdAt", "desc")));
        allDonors = [];
        snap.forEach(d => allDonors.push({ id: d.id, ...d.data() }));
        donorCount.textContent = allDonors.length;
        statDonors.textContent = allDonors.length;
        renderDonorTable(allDonors);
        updateCityStat();
    } catch (err) {
        console.error(err);
        donorTableBody.innerHTML = `<tr><td colspan="7" class="text-center text-danger py-4">
      <i class="bi bi-exclamation-triangle me-2"></i>Failed to load donors. ${err.message}
    </td></tr>`;
    }
}

function renderDonorTable(donors) {
    if (donors.length === 0) {
        donorTableBody.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-5">
      <i class="bi bi-person-x fs-2 d-block mb-2"></i>No donors found.
    </td></tr>`;
        return;
    }

    donorTableBody.innerHTML = donors.map((d, i) => {
        const created = d.createdAt?.toDate
            ? d.createdAt.toDate().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
            : "—";
        const lastDon = d.lastDonated || d.lastDonation || "—";
        const avail = d.available !== false;

        return `
    <tr class="table-row-animate" style="animation-delay:${i * 0.04}s">
      <td class="fw-bold text-dark">#${i + 1}</td>
      <td>
        <div class="d-flex align-items-center gap-2">
          <div class="table-avatar">${getInitials(d.fullName || d.name)}</div>
          <div>
            <div class="fw-600 text-dark" style="font-size:0.88rem;">${esc(d.fullName || d.name || "—")}</div>
            <div class="text-muted" style="font-size:0.75rem;">${esc(d.email || "No email")}</div>
          </div>
        </div>
      </td>
      <td><span class="blood-badge-table">${esc(d.bloodGroup || "—")}</span></td>
      <td class="text-muted" style="font-size:0.85rem;">
        <i class="bi bi-geo-alt-fill me-1 text-danger" style="font-size:0.7rem;"></i>
        ${esc(d.city || d.location || "—")}${d.state ? ", " + esc(d.state) : ""}
      </td>
      <td class="text-muted" style="font-size:0.85rem;">
        <a href="tel:${esc(d.phone || "")}" style="color:inherit;">${esc(d.phone || "—")}</a>
      </td>
      <td>
        <span class="status-pill ${avail ? "pill-active" : "pill-inactive"}">
          <i class="bi bi-circle-fill me-1" style="font-size:0.45rem;"></i>
          ${avail ? "Available" : "Unavailable"}
        </span>
      </td>
      <td>
        <button class="btn btn-danger-soft btn-sm" onclick="triggerDelete('donor','${d.id}','${esc(d.fullName || d.name || "this donor")}')">
          <i class="bi bi-trash3"></i>
        </button>
      </td>
    </tr>`;
    }).join("");
}

// ─────────────────────────────────────────────────────────────
//  DONOR SEARCH FILTER (client-side)
// ─────────────────────────────────────────────────────────────
donorSearch.addEventListener("input", () => {
    const q = donorSearch.value.toLowerCase().trim();
    if (!q) { renderDonorTable(allDonors); return; }
    const filtered = allDonors.filter(d =>
        (d.fullName || d.name || "").toLowerCase().includes(q) ||
        (d.bloodGroup || "").toLowerCase().includes(q) ||
        (d.city || d.location || "").toLowerCase().includes(q) ||
        (d.phone || "").includes(q)
    );
    renderDonorTable(filtered);
});

refreshDonors.addEventListener("click", () => {
    donorSearch.value = "";
    loadDonors();
});

// ─────────────────────────────────────────────────────────────
//  LOAD BLOOD BANKS
// ─────────────────────────────────────────────────────────────
async function loadBanks() {
    bankTableBody.innerHTML = `
    <tr><td colspan="7" class="text-center py-4">
      <div class="spinner-border text-primary spinner-border-sm me-2"></div> Loading blood banks…
    </td></tr>`;

    try {
        const snap = await getDocs(query(collection(db, "bloodBanks"), orderBy("name")));
        allBanks = [];
        snap.forEach(b => allBanks.push({ id: b.id, ...b.data() }));
        bankCount.textContent = allBanks.length;
        statBanks.textContent = allBanks.length;
        updateUnitStat();
        renderBankTable(allBanks);
    } catch (err) {
        console.error(err);
        bankTableBody.innerHTML = `<tr><td colspan="7" class="text-center text-danger py-4">
      <i class="bi bi-exclamation-triangle me-2"></i>Failed to load blood banks. ${err.message}
    </td></tr>`;
    }
}

function renderBankTable(banks) {
    if (banks.length === 0) {
        bankTableBody.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-5">
      <i class="bi bi-hospital fs-2 d-block mb-2"></i>No blood banks found. Add one below or seed dummy data.
    </td></tr>`;
        return;
    }

    bankTableBody.innerHTML = banks.map((b, i) => {
        const units = parseInt(b.availableUnits ?? b.units ?? 0, 10);
        const level = units >= 20 ? "high" : units >= 5 ? "mid" : "critical";
        const levelText = units >= 20 ? "Sufficient" : units >= 5 ? "Low" : "Critical";
        const pct = Math.min(100, Math.round((units / 30) * 100));

        return `
    <tr class="table-row-animate" style="animation-delay:${i * 0.04}s">
      <td class="fw-bold text-dark">#${i + 1}</td>
      <td>
        <div class="fw-600 text-dark" style="font-size:0.88rem;">${esc(b.name || "—")}</div>
        <div class="text-muted" style="font-size:0.75rem;">${esc(b.city || b.location || "—")}</div>
      </td>
      <td><span class="blood-badge-table bank-badge-table">${esc(b.bloodGroup || "All")}</span></td>
      <td>
        <div class="d-flex align-items-center gap-2">
          <div class="unit-mini-bar">
            <div class="unit-mini-fill ${level}" style="width:${pct}%"></div>
          </div>
          <span class="unit-number ${level}">${units}</span>
          <span class="unit-status-pill ${level}">${levelText}</span>
        </div>
      </td>
      <td style="font-size:0.85rem;">
        <a href="tel:${esc(b.contactNumber || b.phone || "")}" class="text-muted">
          ${esc(b.contactNumber || b.phone || "—")}
        </a>
      </td>
      <td style="font-size:0.85rem;">
        ${b.websiteLink || b.website
                ? `<a href="${esc(b.websiteLink || b.website)}" target="_blank" rel="noopener" class="btn-visit-sm">
               <i class="bi bi-box-arrow-up-right me-1"></i>Visit
             </a>`
                : `<span class="text-muted">—</span>`}
      </td>
      <td>
        <button class="btn btn-danger-soft btn-sm" onclick="triggerDelete('bank','${b.id}','${esc(b.name || "this bank")}')">
          <i class="bi bi-trash3"></i>
        </button>
      </td>
    </tr>`;
    }).join("");
}

// ─────────────────────────────────────────────────────────────
//  ADD BLOOD BANK
// ─────────────────────────────────────────────────────────────
addBankForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    bankFormMsg.classList.add("d-none");

    const bankData = {
        name: document.getElementById("bankName").value.trim(),
        city: document.getElementById("bankCity").value.trim(),
        state: document.getElementById("bankState").value,
        bloodGroup: document.getElementById("bankBloodGroup").value,
        availableUnits: parseInt(document.getElementById("bankUnits").value, 10),
        contactNumber: document.getElementById("bankPhone").value.trim(),
        websiteLink: document.getElementById("bankWebsite").value.trim() || null,
        location: document.getElementById("bankCity").value.trim(),
        createdAt: serverTimestamp(),
    };

    if (!bankData.name || !bankData.city || !bankData.bloodGroup || isNaN(bankData.availableUnits)) {
        showBankMsg("Please fill all required fields.", "error");
        return;
    }

    addBankBtn.disabled = true;
    addBankSpinner.classList.remove("d-none");
    addBankBtnText.textContent = "Adding…";

    try {
        await addDoc(collection(db, "bloodBanks"), bankData);
        showToast(`Blood bank "${bankData.name}" added successfully!`);
        addBankForm.reset();
        loadBanks();
    } catch (err) {
        console.error(err);
        showBankMsg("Failed to add blood bank. Try again.", "error");
    } finally {
        addBankBtn.disabled = false;
        addBankSpinner.classList.add("d-none");
        addBankBtnText.textContent = "Add Blood Bank";
    }
});

function showBankMsg(msg, type) {
    bankFormMsg.textContent = msg;
    bankFormMsg.className = `mt-3 small ${type === "error" ? "text-danger" : "text-success"}`;
    bankFormMsg.classList.remove("d-none");
}

// ─────────────────────────────────────────────────────────────
//  DELETE — CONFIRM MODAL
// ─────────────────────────────────────────────────────────────
window.triggerDelete = function (type, id, name) {
    pendingDelete = { type, id, name };
    const label = type === "donor" ? "Donor" : "Blood Bank";
    confirmTitle.textContent = `Delete ${label}`;
    confirmMessage.textContent = `Are you sure you want to permanently delete "${name}"? This action cannot be undone.`;
    if (!bsConfirmModal) bsConfirmModal = new bootstrap.Modal(confirmModal);
    bsConfirmModal.show();
};

confirmAction.addEventListener("click", async () => {
    if (!pendingDelete) return;
    const { type, id, name } = pendingDelete;
    confirmAction.disabled = true;
    confirmAction.textContent = "Deleting…";

    try {
        const colName = type === "donor" ? "donors" : "bloodBanks";
        await deleteDoc(doc(db, colName, id));
        showToast(`"${name}" has been deleted.`, "success");
        bsConfirmModal.hide();
        if (type === "donor") loadDonors();
        else loadBanks();
    } catch (err) {
        console.error(err);
        showToast("Delete failed: " + err.message, "error");
    } finally {
        confirmAction.disabled = false;
        confirmAction.textContent = "Yes, Delete";
        pendingDelete = null;
    }
});

// ─────────────────────────────────────────────────────────────
//  SEED DUMMY BLOOD BANKS
// ─────────────────────────────────────────────────────────────
const dummyBanks = [
    {
        name: "LifeStream Blood Bank",
        city: "Mumbai", state: "Maharashtra",
        bloodGroup: "O+", availableUnits: 28,
        contactNumber: "022-24150000",
        websiteLink: "https://lifestream.org.in",
        location: "Mumbai"
    },
    {
        name: "Red Cross Blood Centre",
        city: "Delhi", state: "Delhi",
        bloodGroup: "A+", availableUnits: 15,
        contactNumber: "011-23711551",
        websiteLink: "https://indianredcross.org",
        location: "Delhi"
    },
    {
        name: "Sanjeevani Blood Bank",
        city: "Bangalore", state: "Karnataka",
        bloodGroup: "B+", availableUnits: 9,
        contactNumber: "080-22868006",
        websiteLink: null,
        location: "Bangalore"
    },
    {
        name: "NovaBio Haematology Centre",
        city: "Chennai", state: "Tamil Nadu",
        bloodGroup: "AB+", availableUnits: 4,
        contactNumber: "044-28193344",
        websiteLink: "https://novabio.in",
        location: "Chennai"
    },
    {
        name: "Hope Blood Services",
        city: "Hyderabad", state: "Telangana",
        bloodGroup: "O-", availableUnits: 2,
        contactNumber: "040-27660099",
        websiteLink: null,
        location: "Hyderabad"
    },
];

seedBanksBtn.addEventListener("click", async () => {
    seedBanksBtn.disabled = true;
    seedBanksBtn.textContent = "Seeding…";

    try {
        const batch = writeBatch(db);
        dummyBanks.forEach(b => {
            const ref = doc(collection(db, "bloodBanks"));
            batch.set(ref, { ...b, createdAt: serverTimestamp() });
        });
        await batch.commit();
        showToast("5 dummy blood banks added successfully!");
        loadBanks();
    } catch (err) {
        console.error(err);
        showToast("Seeding failed: " + err.message, "error");
    } finally {
        seedBanksBtn.disabled = false;
        seedBanksBtn.innerHTML = '<i class="bi bi-database-fill-add me-1"></i> Seed Dummy Banks';
    }
});

// ─────────────────────────────────────────────────────────────
//  STAT HELPERS
// ─────────────────────────────────────────────────────────────
function updateUnitStat() {
    const total = allBanks.reduce((sum, b) => sum + parseInt(b.availableUnits ?? b.units ?? 0, 10), 0);
    statUnits.textContent = total;
}

function updateCityStat() {
    const cities = new Set(allDonors.map(d => (d.city || d.location || "").toLowerCase()).filter(Boolean));
    statCities.textContent = cities.size;
}

// ─────────────────────────────────────────────────────────────
//  UTILITIES
// ─────────────────────────────────────────────────────────────
function getInitials(name) {
    if (!name) return "?";
    return name.trim().split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase();
}

// Expose triggerDelete globally for inline onclick
window.triggerDelete = window.triggerDelete;
