import { existsSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { initializeApp, cert, applicationDefault, getApps, App } from 'firebase-admin/app';
import { getFirestore, Firestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';

let firestoreInstance: Firestore | null = null;
let firebaseAdminApp: App | null = null;
let authVerificationOnly = false;

export function initializeFirebase(): Firestore {
    if (firestoreInstance) {
        return firestoreInstance;
    }

    try {
        const app = getFirebaseAdminApp();
        if (authVerificationOnly) {
            throw new Error(
                'Firestore is unavailable in Firebase auth-verification-only mode; configure Firebase Admin credentials to enable it.',
            );
        }

        firestoreInstance = getFirestore(app);
        console.log('Firebase Admin Firestore initialized successfully.');
        return firestoreInstance;
    } catch (error) {
        console.error('Failed to initialize Firebase:', error);
        throw error;
    }
}

function getEmulatorProjectId(): string {
    const configuredProjectId = process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT;
    if (configuredProjectId?.trim()) return configuredProjectId.trim();

    const firebaseConfig = process.env.FIREBASE_CONFIG?.trim();
    if (firebaseConfig) {
        const parsed = JSON.parse(firebaseConfig) as { projectId?: unknown };
        if (typeof parsed.projectId === "string" && parsed.projectId.trim()) {
            return parsed.projectId.trim();
        }
    }

    throw new Error("Firebase emulator project ID is not configured.");
}

export function getFirestoreDb(): Firestore {
    if (!firestoreInstance) {
        return initializeFirebase();
    }
    return firestoreInstance;
}

export function getFirebaseAdminAuth() {
    return getAuth(getFirebaseAdminApp());
}

function getFirebaseAdminApp(): App {
    if (firebaseAdminApp) return firebaseAdminApp;

    const existingApp = getApps()[0];
    if (existingApp) {
        firebaseAdminApp = existingApp;
        return existingApp;
    }

    if (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST) {
        const projectId = getEmulatorProjectId();
        firebaseAdminApp = initializeApp({ projectId });
        console.log(`Firebase emulators initialized for ${projectId}`);
        return firebaseAdminApp;
    }

    const { credentialsJson, source } = resolveFirebaseCredentials();
    if (credentialsJson) {
        firebaseAdminApp = initializeApp({ credential: cert(JSON.parse(credentialsJson)) });
        console.log(`Firebase Admin initialized from ${source}`);
        return firebaseAdminApp;
    }

    if (process.env.FIREBASE_AUTH_VERIFY_ONLY?.trim().toLowerCase() === 'true') {
        const projectId = getEmulatorProjectId();
        firebaseAdminApp = initializeApp({ projectId });
        authVerificationOnly = true;
        console.log(`Firebase ID-token verification initialized for ${projectId} without admin credentials.`);
        return firebaseAdminApp;
    }

    firebaseAdminApp = initializeApp({ credential: applicationDefault() });
    console.log(`Firebase Admin initialized from ${source}`);
    return firebaseAdminApp;
}

function resolveFirebaseCredentials(): { credentialsJson?: string; source: string } {
    const envCredentials = process.env.FIREBASE_CREDENTIALS?.trim();
    if (envCredentials) {
        if (looksLikeJson(envCredentials)) {
            return { credentialsJson: envCredentials, source: 'FIREBASE_CREDENTIALS (raw JSON)' };
        }

        if (existsSync(envCredentials)) {
            return {
                credentialsJson: readFileSync(envCredentials, 'utf8'),
                source: `FIREBASE_CREDENTIALS (file: ${envCredentials})`,
            };
        }

        throw new Error(
            'FIREBASE_CREDENTIALS was set, but it is neither valid JSON nor an existing file path.'
        );
    }

    const googleCredentials = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
    if (googleCredentials) {
        if (!existsSync(googleCredentials)) {
            throw new Error(
                `GOOGLE_APPLICATION_CREDENTIALS points to a missing file: ${googleCredentials}`
            );
        }

        return {
            credentialsJson: readFileSync(googleCredentials, 'utf8'),
            source: `GOOGLE_APPLICATION_CREDENTIALS (${googleCredentials})`,
        };
    }

    const fallbackPaths = [
        process.env.FIREBASE_CREDENTIALS_FILE?.trim(),
        path.join(os.homedir(), 'serviceAccountKey.json'),
        path.resolve(process.cwd(), 'serviceAccountKey.json'),
    ].filter((candidate): candidate is string => Boolean(candidate));

    for (const candidatePath of fallbackPaths) {
        if (existsSync(candidatePath)) {
            return {
                credentialsJson: readFileSync(candidatePath, 'utf8'),
                source: `fallback file (${candidatePath})`,
            };
        }
    }

    return { source: 'Application Default Credentials' };
}

function looksLikeJson(value: string): boolean {
    const trimmed = value.trim();
    return (trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'));
}
