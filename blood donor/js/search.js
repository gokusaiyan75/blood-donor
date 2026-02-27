// ============================================================
//  BloodLink — search.js
//  Queries "donors" + "bloodBanks" collections in Firestore
//  ES6 Module
// ============================================================

import { db } from "./firebase-config.js";
import {
  collection,
  query,
  where,
  getDocs,
  orderBy,
  limit
} from "https://www.gstatic.com/firebasejs/11.3.1/firebase-firestore.js";

// ── DOM References ─────────────────────────────────────────────
const searchForm = document.getElementById("searchForm");
const bloodGroupInput = document.getElementById("searchBloodGroup");
const cityInput = document.getElementById("searchCity");
const searchBtn = document.getElementById("searchBtn");
const searchBtnText = document.getElementById("searchBtnText");
const searchSpinner = document.getElementById("searchSpinner");

// Result panels
const resultsSection = document.getElementById("resultsSection");
const donorResults = document.getElementById("donorResults");
const bankResults = document.getElementById("bankResults");
const donorCount = document.getElementById("donorCount");
const bankCount = document.getElementById("bankCount");
const donorSection = document.getElementById("donorSection");
const bankSection = document.getElementById("bankSection");
const searchSummary = document.getElementById("searchSummary");
const summaryText = document.getElementById("summaryText");

// ── Utility: set loading state ─────────────────────────────────
function setLoading(on) {
  searchBtn.disabled = on;
  searchSpinner.classList.toggle("d-none", !on);
  searchBtnText.textContent = on ? "Searching…" : "Search Now";
}

// ── Utility: copy to clipboard ─────────────────────────────────
function copyToClipboard(text, btn) {
  navigator.clipboard.writeText(text).then(() => {
    const original = btn.innerHTML;
    btn.innerHTML = '<i class="bi bi-check-lg"></i>';
    btn.classList.add("btn-success");
    btn.classList.remove("btn-outline-secondary");
    setTimeout(() => {
      btn.innerHTML = original;
      btn.classList.remove("btn-success");
      btn.classList.add("btn-outline-secondary");
    }, 1800);
  });
}

// ── Render: Donor Card ─────────────────────────────────────────
function renderDonorCard(donor, id) {
  const d = donor;
  const initials = d.fullName
    ? d.fullName.trim().split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase()
    : "?";
  const available = d.available !== false; // default true
  const lastDonated = d.lastDonated
    ? new Date(d.lastDonated).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    : "First-time donor";

  return `
    <div class="col-md-6 col-lg-4" id="donor-card-${id}">
      <div class="result-card donor-card h-100">
        <div class="result-card-header">
          <div class="donor-avatar">${initials}</div>
          <div class="donor-info">
            <h6 class="donor-name">${escHtml(d.fullName || "Anonymous")}</h6>
            <span class="donor-meta"><i class="bi bi-geo-alt-fill me-1"></i>${escHtml(d.city || "—")}, ${escHtml(d.state || "")}</span>
          </div>
          <span class="blood-badge">${escHtml(d.bloodGroup || "—")}</span>
        </div>
        <div class="result-card-body">
          <div class="info-row">
            <i class="bi bi-calendar3"></i>
            <span>Age: <strong>${d.age || "—"}</strong></span>
          </div>
          <div class="info-row">
            <i class="bi bi-gender-ambiguous"></i>
            <span>Gender: <strong>${capitalize(d.gender) || "—"}</strong></span>
          </div>
          <div class="info-row">
            <i class="bi bi-clock-history"></i>
            <span>Last Donated: <strong>${lastDonated}</strong></span>
          </div>
          <div class="info-row">
            <i class="bi bi-circle-fill ${available ? "text-success" : "text-warning"}" style="font-size:0.55rem;"></i>
            <span>Status: <strong class="${available ? "text-success" : "text-warning"}">${available ? "Available" : "Temporarily Unavailable"}</strong></span>
          </div>
        </div>
        <div class="result-card-footer">
          <a href="tel:${encodeURIComponent(d.phone || "")}" class="btn btn-contact" ${!d.phone ? "disabled" : ""}>
            <i class="bi bi-telephone-fill me-1"></i> ${d.phone ? maskPhone(d.phone) : "N/A"}
          </a>
          <button class="btn btn-icon btn-outline-secondary" title="Copy number"
            onclick="(function(b){ navigator.clipboard.writeText('${d.phone || ""}').then(()=>{ b.innerHTML='<i class=\\'bi bi-check-lg\\'></i>'; b.classList.add('btn-success'); setTimeout(()=>{ b.innerHTML='<i class=\\'bi bi-clipboard\\'>'; b.classList.remove('btn-success'); },1800); }); })(this)">
            <i class="bi bi-clipboard"></i>
          </button>
        </div>
      </div>
    </div>`;
}

// ── Render: Blood Bank Card ────────────────────────────────────
function renderBankCard(bank, id) {
  const b = bank;
  const units = parseInt(b.availableUnits ?? b.units ?? 0, 10);
  const unitLevel = units >= 20 ? "high" : units >= 5 ? "mid" : "critical";
  const unitLabel = units >= 20 ? "Sufficient" : units >= 5 ? "Low Stock" : "Critical";
  const pct = Math.min(100, Math.round((units / 30) * 100));

  return `
    <div class="col-md-6 col-lg-4" id="bank-card-${id}">
      <div class="result-card bank-card h-100">
        <div class="bank-card-top">
          <div class="bank-icon"><i class="bi bi-hospital-fill"></i></div>
          <div class="bank-info">
            <h6 class="bank-name">${escHtml(b.name || "Blood Bank")}</h6>
            <span class="donor-meta"><i class="bi bi-geo-alt-fill me-1"></i>${escHtml(b.city || "—")}, ${escHtml(b.state || "")}</span>
          </div>
          <span class="blood-badge bank-badge">${escHtml(b.bloodGroup || "All")}</span>
        </div>
        <div class="result-card-body">
          <div class="units-row">
            <span class="units-label">Available Units</span>
            <span class="units-value ${unitLevel}">${units} <small>units</small></span>
          </div>
          <div class="units-bar">
            <div class="units-fill ${unitLevel}" style="width: ${pct}%"></div>
          </div>
          <span class="unit-status-badge ${unitLevel}">${unitLabel}</span>
          ${b.address ? `<div class="info-row mt-2"><i class="bi bi-pin-map"></i><span>${escHtml(b.address)}</span></div>` : ""}
          ${b.hours ? `<div class="info-row"><i class="bi bi-clock"></i><span>Hours: <strong>${escHtml(b.hours)}</strong></span></div>` : ""}
        </div>
        <div class="result-card-footer">
          ${b.phone ? `<a href="tel:${encodeURIComponent(b.phone)}" class="btn btn-contact">
            <i class="bi bi-telephone-fill me-1"></i> ${escHtml(b.phone)}
          </a>` : `<span class="text-muted" style="font-size:0.82rem;">No phone listed</span>`}
          ${b.website ? `<a href="${escHtml(b.website)}" target="_blank" rel="noopener" class="btn btn-visit">
            <i class="bi bi-box-arrow-up-right me-1"></i> Website
          </a>` : ""}
        </div>
      </div>
    </div>`;
}

// ── Render: Empty State ────────────────────────────────────────
function renderEmpty(type) {
  return `
    <div class="col-12">
      <div class="empty-state">
        <div class="empty-icon">
          <i class="bi bi-${type === "donor" ? "person-x" : "hospital"}"></i>
        </div>
        <h6 class="empty-title">No ${type === "donor" ? "Donors" : "Blood Banks"} Found</h6>
        <p class="empty-desc">
          ${type === "donor"
      ? "No registered donors match your search. Try a different blood group or broader city name."
      : "No blood banks listed in this area for the selected blood group."}
        </p>
      </div>
    </div>`;
}

// ── Render: Error State ────────────────────────────────────────
function renderError(msg) {
  return `
    <div class="col-12">
      <div class="empty-state error-state">
        <div class="empty-icon text-danger"><i class="bi bi-exclamation-circle"></i></div>
        <h6 class="empty-title text-danger">Error Loading Data</h6>
        <p class="empty-desc">${msg}</p>
      </div>
    </div>`;
}

// ── Helpers ────────────────────────────────────────────────────
function escHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
function capitalize(str) {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1);
}
function maskPhone(phone) {
  // Show first 5 digits, mask last 5 for privacy
  const p = String(phone);
  return p.length >= 10 ? p.slice(0, 5) + "XXXXX" : p;
}

// ── Main Search Function ───────────────────────────────────────
async function runSearch(bloodGroup, city) {
  setLoading(true);
  donorResults.innerHTML = "";
  bankResults.innerHTML = "";

  // Update summary
  summaryText.textContent =
    `Showing results for Blood Group: ${bloodGroup}` +
    (city ? ` · City: ${city}` : " · All Locations");
  searchSummary.classList.remove("d-none");
  resultsSection.classList.add("d-block");
  document.getElementById("initialPrompt").style.display = "none";
  resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });

  try {
    // ── Query 1: Donors ──────────────────────────────────────
    let donorQuery;
    if (city) {
      donorQuery = query(
        collection(db, "donors"),
        where("bloodGroup", "==", bloodGroup),
        where("status", "==", "active"),
        limit(30)
      );
    } else {
      donorQuery = query(
        collection(db, "donors"),
        where("bloodGroup", "==", bloodGroup),
        where("status", "==", "active"),
        limit(30)
      );
    }

    const donorSnap = await getDocs(donorQuery);

    // Filter by city client-side (case-insensitive partial match)
    const cityLower = city ? city.trim().toLowerCase() : "";
    let donors = [];
    donorSnap.forEach(doc => {
      const d = doc.data();
      if (!cityLower || (d.city && d.city.toLowerCase().includes(cityLower))) {
        donors.push({ id: doc.id, ...d });
      }
    });

    // Sort: available donors first
    donors.sort((a, b) => (b.available ? 1 : 0) - (a.available ? 1 : 0));

    // Render donors
    donorCount.textContent = donors.length;
    if (donors.length === 0) {
      donorResults.innerHTML = renderEmpty("donor");
    } else {
      donorResults.innerHTML = donors.map(d => renderDonorCard(d, d.id)).join("");
    }

    // ── Query 2: Blood Banks ─────────────────────────────────
    let bankQuery;
    if (city) {
      bankQuery = query(
        collection(db, "bloodBanks"),
        where("bloodGroup", "==", bloodGroup),
        limit(20)
      );
    } else {
      bankQuery = query(
        collection(db, "bloodBanks"),
        where("bloodGroup", "==", bloodGroup),
        limit(20)
      );
    }

    const bankSnap = await getDocs(bankQuery);
    let banks = [];
    bankSnap.forEach(doc => {
      const b = doc.data();
      if (!cityLower || (b.city && b.city.toLowerCase().includes(cityLower))) {
        banks.push({ id: doc.id, ...b });
      }
    });

    // Sort: more units first
    banks.sort((a, b) => (parseInt(b.availableUnits ?? b.units ?? 0)) - (parseInt(a.availableUnits ?? a.units ?? 0)));

    // Render banks
    bankCount.textContent = banks.length;
    if (banks.length === 0) {
      bankResults.innerHTML = renderEmpty("bank");
    } else {
      bankResults.innerHTML = banks.map(b => renderBankCard(b, b.id)).join("");
    }

  } catch (err) {
    console.error("Search error:", err);
    const errMsg = err.code === "failed-precondition"
      ? "Database index is being built. Please try again in a moment, or create the required Firestore composite index."
      : "Could not load results. Please check your internet connection.";
    donorResults.innerHTML = renderError(errMsg);
    bankResults.innerHTML = renderError(errMsg);
    donorCount.textContent = "—";
    bankCount.textContent = "—";
  } finally {
    setLoading(false);
  }
}

// ── Form Submit ────────────────────────────────────────────────
searchForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const bg = bloodGroupInput.value;
  const city = cityInput.value.trim();
  if (!bg) {
    bloodGroupInput.focus();
    bloodGroupInput.classList.add("is-invalid");
    return;
  }
  bloodGroupInput.classList.remove("is-invalid");
  runSearch(bg, city);
});

bloodGroupInput.addEventListener("change", () => {
  bloodGroupInput.classList.remove("is-invalid");
});

// ── Quick-search tiles (blood group shortcuts) ─────────────────
document.querySelectorAll(".quick-bg-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    bloodGroupInput.value = btn.dataset.bg;
    document.querySelectorAll(".quick-bg-btn").forEach(b => b.classList.remove("active-bg"));
    btn.classList.add("active-bg");
  });
});
