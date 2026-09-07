import { getApps, initializeApp } from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js';
import { getAuth, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js';

const API_BASE = String(window.__FANTASY_API_BASE__ || '/api').replace(/\/+$/, '');

let auth = null;
let currentUser = null;
let initialized = false;
let resolveReady;

const ready = new Promise((resolve) => {
    resolveReady = resolve;
});

export async function initializeFantasyAuth() {
    if (initialized) return ready;
    initialized = true;

    let firebaseConfig = window.__FIREBASE_WEB_CONFIG__ || null;
    if (!firebaseConfig && window.__FANTASY_API_BASE__) {
        const response = await fetch(`${API_BASE}/runtime-config`);
        if (response.ok) {
            const payload = await response.json();
            firebaseConfig = payload.firebaseConfig || null;
        }
    }

    if (!firebaseConfig || !Object.values(firebaseConfig).every(Boolean)) {
        resolveReady(null);
        return ready;
    }

    const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
    auth = getAuth(app);
    onAuthStateChanged(auth, (user) => {
        currentUser = user;
        resolveReady(user);
    });
    return ready;
}

export async function getFantasyUser() {
    return currentUser || (initialized ? await ready : null);
}

export async function getFantasyIdToken() {
    const user = await getFantasyUser();
    return user ? user.getIdToken() : null;
}
