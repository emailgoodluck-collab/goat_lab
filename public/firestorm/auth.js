import { getApps, initializeApp } from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js';
import {
    createUserWithEmailAndPassword,
    getAuth,
    getRedirectResult,
    onAuthStateChanged,
    sendPasswordResetEmail,
    signInWithEmailAndPassword,
    signOut,
} from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js';
import { settleRedirectResult } from './auth-redirect.js';
import { getCurrentAuthUser } from './auth-user.js';

const API_BASE = String(window.__FANTASY_API_BASE__ || '/api').replace(/\/+$/, '');

let auth = null;
let currentUser = null;
let initialized = false;
let initializationError = null;
let authStateReady = false;
const authStateListeners = new Set();
let resolveReady;

const ready = new Promise((resolve) => {
    resolveReady = resolve;
});

export async function initializeFantasyAuth() {
    if (initialized) return ready;
    initialized = true;

    try {
        let firebaseConfig = window.__FIREBASE_WEB_CONFIG__ || null;
        if (!firebaseConfig && window.__FANTASY_API_BASE__) {
            const response = await fetch(`${API_BASE}/runtime-config`);
            if (response.ok) {
                const payload = await response.json();
                firebaseConfig = payload.firebaseConfig || null;
            }
        }

        if (!firebaseConfig || !Object.values(firebaseConfig).every(Boolean)) {
            throw new Error('Firebase authentication is not configured.');
        }

        const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
        auth = getAuth(app);
        await settleRedirectResult(auth, getRedirectResult, (error) => {
            initializationError = error;
            console.error('Firebase redirect sign-in did not complete:', error);
        });
        onAuthStateChanged(auth, (user) => {
            currentUser = user;
            authStateReady = true;
            resolveReady(user);
            authStateListeners.forEach((listener) => listener(user));
        });
        return ready;
    } catch (error) {
        resolveReady(null);
        throw error;
    }
}

export function subscribeFantasyAuthState(listener) {
    authStateListeners.add(listener);
    if (authStateReady) listener(currentUser);
    return () => authStateListeners.delete(listener);
}

export function getFantasyAuthInitializationError() {
    return initializationError;
}

export async function getFantasyUser() {
    return initialized ? getCurrentAuthUser(auth, await ready) : null;
}

export async function getFantasyIdToken() {
    const user = await getFantasyUser();
    return user ? user.getIdToken() : null;
}

export async function signInWithEmail(email, password, createAccount = false) {
    if (!auth) throw new Error('Firebase authentication is not initialized.');
    const normalizedEmail = email.trim();
    if (!normalizedEmail || !password) throw new Error('Enter your email and password.');
    if (createAccount && password.length < 6) throw new Error('Use a password with at least 6 characters.');

    const result = await (createAccount
        ? createUserWithEmailAndPassword(auth, normalizedEmail, password)
        : signInWithEmailAndPassword(auth, normalizedEmail, password));
    currentUser = result.user;
    return result;
}

export async function sendFantasyPasswordReset(email) {
    if (!auth) throw new Error('Firebase authentication is not initialized.');
    const normalizedEmail = email.trim();
    if (!normalizedEmail) throw new Error('Enter your email address first.');
    await sendPasswordResetEmail(auth, normalizedEmail);
}

export async function signOutFantasyUser() {
    if (!auth) throw new Error('Firebase authentication is not initialized.');
    await signOut(auth);
    currentUser = null;
}
