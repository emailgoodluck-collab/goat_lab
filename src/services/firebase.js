import { initializeApp, getApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

let appInstance = null;

export function getFirebaseConfig() {
    const config = {
        apiKey: import.meta.env?.VITE_FIREBASE_API_KEY || import.meta.env?.FIREBASE_WEB_API_KEY || '',
        authDomain: import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN || import.meta.env?.FIREBASE_WEB_AUTH_DOMAIN || '',
        projectId: import.meta.env?.VITE_FIREBASE_PROJECT_ID || import.meta.env?.FIREBASE_WEB_PROJECT_ID || '',
        storageBucket: import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET || import.meta.env?.FIREBASE_WEB_STORAGE_BUCKET || '',
        messagingSenderId: import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID || import.meta.env?.FIREBASE_WEB_MESSAGING_SENDER_ID || '',
        appId: import.meta.env?.VITE_FIREBASE_APP_ID || import.meta.env?.FIREBASE_WEB_APP_ID || '',
    };

    return config;
}

export function getFirebaseApp() {
    if (appInstance) return appInstance;
    if (getApps().length > 0) {
        appInstance = getApp();
        return appInstance;
    }

    const config = getFirebaseConfig();
    const hasConfig = Object.values(config).every(Boolean);
    if (!hasConfig) {
        throw new Error('Missing Firebase web config');
    }

    appInstance = initializeApp(config);
    return appInstance;
}

export function getFirebaseAuth() {
    return getAuth(getFirebaseApp());
}

export function getFirebaseDb() {
    return getFirestore(getFirebaseApp());
}
