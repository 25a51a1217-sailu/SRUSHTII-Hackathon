// Firebase JavaScript SDK (modular CDN v13.5.1)
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

// Note: Never put Firebase Admin SDK service account JSON or private keys in frontend code.
const firebaseConfig = {
  apiKey: "AIzaSyDeYgeU9ZGgcwdgXaymvg1Kltke9Q-gpwU",
  authDomain: "srushtii-hackathon.firebaseapp.com",
  projectId: "srushtii-hackathon",
  storageBucket: "srushtii-hackathon.firebasestorage.app",
  messagingSenderId: "978596196838",
  appId: "1:978596196838:web:cb2ea68d66c040ad51e627",
  measurementId: "G-VXYFTRCQH9"
};

// Initialize Firebase and Cloud Firestore
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

export { app, db };
