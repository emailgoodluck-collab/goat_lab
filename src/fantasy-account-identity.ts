import type { Firestore } from "firebase-admin/firestore";

export interface FantasyAccountIdentity {
    accountId: string;
    uid: string;
    email: string | null;
    emailVerified: boolean;
    projectId: string | null;
    signInProvider: string | null;
}

export function buildFantasyAccountIdentity(value: unknown): FantasyAccountIdentity {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw new Error("invalid_firebase_user_identity");
    }

    const claims = value as Record<string, unknown>;
    if (typeof claims.uid !== "string" || !claims.uid.trim()) {
        throw new Error("invalid_firebase_user_identity");
    }

    const firebaseClaims = typeof claims.firebase === "object" && claims.firebase !== null
        ? claims.firebase as Record<string, unknown>
        : {};
    const optionalString = (candidate: unknown): string | null =>
        typeof candidate === "string" && candidate.trim() ? candidate.trim() : null;
    const email = optionalString(claims.email)?.toLowerCase() ?? null;

    return {
        accountId: claims.uid,
        uid: claims.uid,
        email,
        emailVerified: claims.email_verified === true,
        projectId: optionalString(claims.aud),
        signInProvider: optionalString(firebaseClaims.sign_in_provider),
    };
}

export async function registerFantasyAccountIdentity(
    db: Firestore,
    identity: FantasyAccountIdentity,
): Promise<void> {
    const accountRef = db.collection("fantasy_account_registry").doc(identity.uid);
    const now = new Date().toISOString();

    await db.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(accountRef);
        const existing = snapshot.data() || {};
        const record: Record<string, unknown> = {
            schemaVersion: 1,
            accountId: identity.accountId,
            uid: identity.uid,
            emailVerified: identity.emailVerified,
            createdAt: existing.createdAt || now,
            lastSeenAt: now,
        };

        if (identity.email) record.emailNormalized = identity.email;
        else if (typeof existing.emailNormalized === "string") record.emailNormalized = existing.emailNormalized;

        if (identity.projectId) record.projectId = identity.projectId;
        else if (typeof existing.projectId === "string") record.projectId = existing.projectId;

        if (identity.signInProvider) record.lastSignInProvider = identity.signInProvider;
        else if (typeof existing.lastSignInProvider === "string") {
            record.lastSignInProvider = existing.lastSignInProvider;
        }

        transaction.set(accountRef, record, { merge: true });
    });
}
