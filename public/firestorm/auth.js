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

    const response = await fetch(`${API_BASE}/runtime-config`);
    if (!response.ok) {
        resolveReady(null);
        return ready;
    }

    const payload = await response.json();
    if (!payload.firebaseConfig) {
        resolveReady(null);
        return ready;
    }

    const app = getApps().length ? getApps()[0] : initializeApp(payload.firebaseConfig);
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
