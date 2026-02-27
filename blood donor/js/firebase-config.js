// ============================================================
//  BloodLink — firebase-config.js
//  Firebase App Initialization (ES6 Module)
//  Exports: db (Firestore), auth (Firebase Auth)
// ============================================================

import { initializeApp }         from "https://www.gstatic.com/firebasejs/11.3.1/firebase-app.js";
import { getFirestore }          from "https://www.gstatic.com/firebasejs/11.3.1/firebase-firestore.js";
import { getAuth }               from "https://www.gstatic.com/firebasejs/11.3.1/firebase-auth.js";

// ── YOUR FIREBASE PROJECT CONFIG ──────────────────────────────
//  Replace the values below with your actual Firebase project
//  settings from: Firebase Console → Project Settings → General
// ─────────────────────────────────────────────────────────────
const firebaseConfig = {
  apiKey: "AIzaSyDQooE5-Ouby4XhNU3I3i0naAodY67zto0",
  authDomain: "blood-donor-55d77.firebaseapp.com",
  projectId: "blood-donor-55d77",
  storageBucket: "blood-donor-55d77.firebasestorage.app",
  messagingSenderId: "740704032187",
  appId: "1:740704032187:web:a3eec3ad7be4046f56209e"
};


// Initialize Firebase
const app  = initializeApp(firebaseConfig);

// Initialize Firestore Database
const db   = getFirestore(app);

// Initialize Firebase Authentication
const auth = getAuth(app);

// Named exports — import these in donor.js, search.js, admin.js
export { db, auth };
