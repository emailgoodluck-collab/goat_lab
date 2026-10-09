import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('Firebase auth-only mode verifies tokens without ADC and blocks Firestore clearly', () => {
    const script = `
        import { getFirebaseAdminAuth, initializeFirebase } from './dist/firebase-admin.js';
        const auth = getFirebaseAdminAuth();
        if (auth.app.options.projectId !== 'fantasy-edge-2hlqj') process.exit(2);
        try {
            initializeFirebase();
            process.exit(3);
        } catch (error) {
            if (!String(error.message).includes('auth-verification-only mode')) process.exit(4);
            console.log('auth-only mode verified');
            process.exit(0);
        }
    `;
    const emptyHome = os.tmpdir();
    const env = {
        ...process.env,
        FIREBASE_AUTH_VERIFY_ONLY: 'true',
        FIREBASE_CREDENTIALS_FILE: path.join(emptyHome, 'missing-service-account.json'),
        GCLOUD_PROJECT: 'fantasy-edge-2hlqj',
        HOME: emptyHome,
        USERPROFILE: emptyHome,
    };
    delete env.FIREBASE_CREDENTIALS;
    delete env.GOOGLE_APPLICATION_CREDENTIALS;

    const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
        cwd: projectRoot,
        env,
        encoding: 'utf8',
    });

    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.match(result.stdout, /auth-only mode verified/);
});
