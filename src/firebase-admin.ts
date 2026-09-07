import { existsSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { initializeApp, cert, applicationDefault, getApps } from 'firebase-admin/app';
import { getFirestore, Firestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';

let firestoreInstance: Firestore | null = null;

/**
 * Initialize Firebase Admin SDK.
 *
 * Credential resolution order:
 * 1. FIREBASE_CREDENTIALS as raw JSON
 * 2. FIREBASE_CREDENTIALS as a file path
 * 3. GOOGLE_APPLICATION_CREDENTIALS as a file path
 * 4. Common local fallback files (user home, repo root)
 */
export function initializeFirebase(): Firestore {
    if (firestoreInstance) {
        return firestoreInstance;
    }

    try {
        // Initialize only if not already initialized
        if (getApps().length === 0) {
            const { credentialsJson, source } = resolveFirebaseCredentials();
            initializeApp(credentialsJson
                ? { credential: cert(JSON.parse(credentialsJson)) }
                : { credential: applicationDefault() });
            firestoreInstance = getFirestore();
            console.log(`Firebase initialized successfully from ${source}`);
            return firestoreInstance;
        }

        firestoreInstance = getFirestore();
        console.log('Firebase Admin app already initialized');
        return firestoreInstance;
    } catch (error) {
        console.error('Failed to initialize Firebase:', error);
        throw error;
    }
}

export function getFirestoreDb(): Firestore {
    if (!firestoreInstance) {
        return initializeFirebase();
    }
    return firestoreInstance;
}

export function getFirebaseAdminAuth() {
    initializeFirebase();
    return getAuth();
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
