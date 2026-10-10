interface FirestoreValue {
    [key: string]: unknown;
}

interface FirestoreDocument {
    fields?: Record<string, FirestoreValue>;
}

const WALLET_FIELDS = [
    "coins",
    "pendingRevenue",
    "claimedRevenue",
    "availableEarningsMinor",
    "lockedEarningsMinor",
    "escrowedWagersMinor",
    "pendingWithdrawalMinor",
    "paidOutMinor",
    "currency",
    "currencyExponent",
    "updatedAt",
] as const;

export class FirestoreWalletReadError extends Error {
    constructor(readonly status: number) {
        super(`Firestore wallet request failed with status ${status}.`);
        this.name = "FirestoreWalletReadError";
    }
}

export async function readFirestoreWallet(
    userId: string,
    idToken: string,
    fetchImpl: typeof fetch = fetch,
): Promise<Record<string, unknown> | null> {
    const projectId = getFirebaseProjectId();
    const documentPath = [
        "users",
        encodeURIComponent(userId),
        "wallets",
        "primary",
    ].join("/");
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/${documentPath}`;

    let response: Response;
    try {
        response = await fetchImpl(url, {
            headers: { Authorization: `Bearer ${idToken}` },
            signal: AbortSignal.timeout(10_000),
        });
    } catch {
        throw new Error("Firestore wallet network request failed.");
    }

    if (response.status === 404) return null;
    if (!response.ok) throw new FirestoreWalletReadError(response.status);

    const document = await response.json() as FirestoreDocument;
    const fields = document.fields ?? {};
    const wallet: Record<string, unknown> = {};
    for (const field of WALLET_FIELDS) {
        if (Object.prototype.hasOwnProperty.call(fields, field)) {
            wallet[field] = decodeFirestoreValue(fields[field]);
        }
    }
    return wallet;
}

function getFirebaseProjectId(): string {
    const directProjectId = process.env.FIREBASE_WEB_PROJECT_ID?.trim()
        || process.env.GCLOUD_PROJECT?.trim()
        || process.env.GOOGLE_CLOUD_PROJECT?.trim();
    if (directProjectId) return directProjectId;

    const firebaseConfig = process.env.FIREBASE_CONFIG?.trim();
    if (firebaseConfig) {
        const parsed = JSON.parse(firebaseConfig) as { projectId?: unknown };
        if (typeof parsed.projectId === "string" && parsed.projectId.trim()) {
            return parsed.projectId.trim();
        }
    }

    throw new Error("Firebase project ID is required to read the wallet.");
}

function decodeFirestoreValue(value: FirestoreValue): unknown {
    if (Object.prototype.hasOwnProperty.call(value, "nullValue")) return null;
    if (typeof value.stringValue === "string") return value.stringValue;
    if (typeof value.booleanValue === "boolean") return value.booleanValue;
    if (typeof value.integerValue === "string") {
        const parsed = Number(value.integerValue);
        if (!Number.isSafeInteger(parsed)) {
            throw new Error("Firestore wallet contains an integer outside the safe range.");
        }
        return parsed;
    }
    if (typeof value.doubleValue === "number" && Number.isFinite(value.doubleValue)) {
        return value.doubleValue;
    }
    if (typeof value.timestampValue === "string") return value.timestampValue;
    if (typeof value.referenceValue === "string") return value.referenceValue;
    if (typeof value.bytesValue === "string") return value.bytesValue;

    if (typeof value.arrayValue === "object" && value.arrayValue !== null) {
        const arrayValue = value.arrayValue as { values?: FirestoreValue[] };
        return (arrayValue.values ?? []).map(decodeFirestoreValue);
    }
    if (typeof value.mapValue === "object" && value.mapValue !== null) {
        const mapValue = value.mapValue as { fields?: Record<string, FirestoreValue> };
        return Object.fromEntries(
            Object.entries(mapValue.fields ?? {}).map(([key, fieldValue]) => [
                key,
                decodeFirestoreValue(fieldValue),
            ]),
        );
    }

    throw new Error("Firestore wallet contains an unsupported field value.");
}
