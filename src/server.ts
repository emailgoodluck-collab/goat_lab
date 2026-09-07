import express, { Request, Response, NextFunction } from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { getFirestoreDb, getFirebaseAdminAuth, initializeFirebase } from "./firebase-admin.js";
import { syncPlayersToFirestore, getAvailablePlayersFromFirestore, draftPlayer, undraftPlayer } from "./fpl-sync.js";
import { createWithdrawalRouter } from "./withdrawal-service.js";

const app = express();
const port = process.env.PORT ? Number(process.env.PORT) : 8080;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

app.use(express.json());
app.use(express.static(rootDir));

const allowedOrigins = new Set(
    (process.env.ALLOWED_ORIGINS || "https://fantasy-edge-2hlqj.web.app")
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
);

app.use((req: Request, res: Response, next: NextFunction) => {
    const origin = req.header("origin");
    if (origin && allowedOrigins.has(origin)) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Vary", "Origin");
        res.setHeader("Access-Control-Allow-Credentials", "true");
    }

    res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Constructor-Token");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    if (req.method === "OPTIONS") {
        return res.status(204).end();
    }
    next();
});

function hasConstructorAccess(req: Request) {
    const token = process.env.CONSTRUCTOR_ADMIN_TOKEN?.trim();
    return Boolean(token) && req.header("x-constructor-token") === token;
}

async function requireFirebaseUser(req: Request, res: Response): Promise<string | null> {
    const header = req.header("authorization") || "";
    const match = header.match(/^Bearer\s+(.+)$/i);
    if (!match) {
        res.status(401).json({ success: false, error: "auth_required" });
        return null;
    }

    try {
        const decoded = await getFirebaseAdminAuth().verifyIdToken(match[1]);
        return decoded.uid;
    } catch (err) {
        console.error("Firebase auth verification failed:", err);
        res.status(401).json({ success: false, error: "invalid_auth_token" });
        return null;
    }
}

app.use((req: Request, res: Response, next: NextFunction) => {
    const start = process.hrtime.bigint();
    res.on("finish", () => {
        const durationMs = Number(process.hrtime.bigint() - start) / 1_000_000;
        console.debug(`${req.method} ${req.originalUrl} ${res.statusCode} - ${durationMs.toFixed(2)}ms`);
    });
    next();
});

app.get("/", (_req: Request, res: Response) => {
    res.sendFile(path.join(rootDir, "index.html"));
});

// Goal Diggers is one routed fantasy application. Keep stable product URLs
// while the legacy HTML entry points continue to work.
app.get("/fantasy", (_req: Request, res: Response) => {
    res.redirect(302, "/firestorm-odp.html#fantasy");
});

app.get("/draft", (_req: Request, res: Response) => {
    res.redirect(302, "/firestorm-odp.html#draft");
});

app.get("/community", (_req: Request, res: Response) => {
    res.redirect(302, "/firestorm-odp.html#community");
});

app.get("/forum", (_req: Request, res: Response) => {
    res.redirect(302, "/firestorm-odp.html#community");
});

app.get("/predictions", (_req: Request, res: Response) => {
    res.sendFile(path.join(rootDir, "predictions.html"));
});

app.get("/terms", (_req: Request, res: Response) => {
    res.sendFile(path.join(rootDir, "terms.html"));
});

app.get("/privacy", (_req: Request, res: Response) => {
    res.sendFile(path.join(rootDir, "privacy.html"));
});

app.get("/health/live", (_req: Request, res: Response) => {
    res.status(200).json({ status: "live" });
});

app.get("/health/ready", (_req: Request, res: Response) => {
    res.status(200).json({ status: "ready" });
});

app.get("/api/runtime-config", (_req: Request, res: Response) => {
    const firebaseConfig = {
        apiKey: process.env.FIREBASE_WEB_API_KEY?.trim() || "",
        authDomain: process.env.FIREBASE_WEB_AUTH_DOMAIN?.trim() || "",
        projectId: process.env.FIREBASE_WEB_PROJECT_ID?.trim() || "",
        storageBucket: process.env.FIREBASE_WEB_STORAGE_BUCKET?.trim() || "",
        messagingSenderId: process.env.FIREBASE_WEB_MESSAGING_SENDER_ID?.trim() || "",
        appId: process.env.FIREBASE_WEB_APP_ID?.trim() || "",
    };

    const hasFirebaseConfig = Object.values(firebaseConfig).every(Boolean);
    return res.json({
        firebaseConfig: hasFirebaseConfig ? firebaseConfig : null,
    });
});

app.get("/api/fantasy/season-status", (_req: Request, res: Response) => {
    const deadline = process.env.FANTASY_GAMEWEEK_LOCK?.trim() || "";
    const fallback = new Date();
    fallback.setHours(18, 30, 0, 0);
    const daysUntilFriday = (5 - fallback.getDay() + 7) % 7 || 7;
    fallback.setDate(fallback.getDate() + daysUntilFriday);

    return res.json({
        currentSeason: process.env.FANTASY_SEASON_LABEL?.trim() || "2026/27",
        nextLockAt: deadline || fallback.toISOString(),
        source: deadline ? "configured" : "server_fallback",
    });
});

const launchEmailSchema = z.object({ email: z.string().email().max(254) });

app.post("/api/launch/subscribe", async (req: Request, res: Response) => {
    const parsed = launchEmailSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "valid_email_required" });

    const apiKey = process.env.MAILCHIMP_API_KEY?.trim();
    const audienceId = process.env.MAILCHIMP_AUDIENCE_ID?.trim();
    const dataCenter = process.env.MAILCHIMP_DATA_CENTER?.trim() || apiKey?.split("-").pop();
    if (!apiKey || !audienceId || !dataCenter) {
        return res.status(503).json({ error: "signup_not_configured" });
    }

    try {
        const response = await fetch(`https://${dataCenter}.api.mailchimp.com/3.0/lists/${encodeURIComponent(audienceId)}/members`, {
            method: "POST",
            headers: {
                Authorization: `Basic ${Buffer.from(`arena:${apiKey}`).toString("base64")}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ email_address: parsed.data.email, status: "pending" }),
        });
        if (!response.ok && response.status !== 400) throw new Error(`mailchimp_${response.status}`);
        return res.status(202).json({ status: "confirmation_sent" });
    } catch (error) {
        console.error("/api/launch/subscribe error:", error);
        return res.status(502).json({ error: "signup_provider_unavailable" });
    }
});

type NewsItem = { title: string; url: string; source: string; publishedAt: string };

app.get("/api/news", async (_req: Request, res: Response) => {
    const feedUrl = process.env.SPORTS_NEWS_FEED_URL?.trim();
    if (!feedUrl || !/^https:\/\//i.test(feedUrl)) {
        return res.status(503).json({ error: "news_feed_not_configured", articles: [] });
    }

    try {
        const upstream = await fetch(feedUrl, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(7_000) });
        if (!upstream.ok) throw new Error(`news_${upstream.status}`);
        const payload = await upstream.json() as { articles?: unknown[]; data?: unknown[] } | unknown[];
        const rows = Array.isArray(payload) ? payload : payload.articles || payload.data || [];
        const articles: NewsItem[] = rows.slice(0, 12).flatMap((entry): NewsItem[] => {
            if (!entry || typeof entry !== "object") return [];
            const item = entry as Record<string, unknown>;
            const title = String(item.title || item.headline || "").trim();
            const url = String(item.url || item.link || "").trim();
            if (!title || !/^https?:\/\//i.test(url)) return [];
            const sourceValue = item.source;
            const source = sourceValue && typeof sourceValue === "object"
                ? String((sourceValue as Record<string, unknown>).name || "Sports feed")
                : String(sourceValue || "Sports feed");
            return [{ title, url, source, publishedAt: String(item.publishedAt || item.published_at || item.date || "") }];
        });
        res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
        return res.json({ articles, updatedAt: new Date().toISOString() });
    } catch (error) {
        console.error("/api/news error:", error);
        return res.status(502).json({ error: "news_provider_unavailable", articles: [] });
    }
});

app.get("/constructor", (req: Request, res: Response) => {
    if (!hasConstructorAccess(req)) return res.status(404).end();
    return res.sendFile(path.join(rootDir, ".private", "constructor.html"));
});

// Arena bridge: keep the CUPS-style app flow behind the server and persist
// engagement in Firestore without exposing service-account credentials.
const quadrantSchema = z.object({
    quadrant: z.enum(["home_of_truth", "arena_hub", "fantasy_analytics", "matchroom"]),
    query: z.string().max(500).optional(),
});

app.post("/api/arena/quadrant", async (req: Request, res: Response) => {
    const parsed = quadrantSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ error: "invalid_quadrant_request", details: parsed.error.flatten() });
    }

    const now = new Date().toISOString();
    const responses = {
        home_of_truth: {
            quadrant: "Home of Truth",
            status: "LIVE",
            announcements: [
                { id: 1, title: "Arena Prime online", category: "System", timestamp: now },
                { id: 2, title: "Live intelligence channel active", category: "Sports", timestamp: now },
            ],
        },
        arena_hub: {
            quadrant: "Arena Hub",
            community_links: {
                forum: "/forum-updated.html",
                predictions: "/predictions.html",
                premium_anchor: "https://t.me/GoaldigasBot",
            },
        },
        fantasy_analytics: {
            quadrant: "Fantasy & Analytics",
            analysis: parsed.data.query || "Fantasy analytics is ready for the next matchday request.",
            tier_used: "local-arena",
        },
        matchroom: {
            quadrant: "Matchroom Interface",
            telemetry: { latency_ms: 1.2, active_stream: true, engine_status: "READY" },
        },
    };

    return res.json(responses[parsed.data.quadrant]);
});

const engagementSchema = z.object({
    userId: z.string().min(1).max(128),
    activity: z.object({
        comments: z.number().int().min(0).default(0),
        predictions: z.number().int().min(0).default(0),
        upvotes: z.number().int().min(0).default(0),
        totalCommunityWeight: z.number().min(0).default(1),
        communityPot: z.number().min(0).default(100),
    }),
});

app.post("/api/arena/engagement", async (req: Request, res: Response) => {
    const configuredToken = process.env.ARENA_INTERNAL_TOKEN?.trim();
    const authorization = req.header("authorization") || "";
    if (!configuredToken || authorization !== `Bearer ${configuredToken}`) {
        return res.status(401).json({ error: "arena_auth_required" });
    }

    const parsed = engagementSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ error: "invalid_engagement_request", details: parsed.error.flatten() });
    }

    const { userId, activity } = parsed.data;
    const weight = activity.comments + activity.predictions * 2.5 + activity.upvotes * 0.5;
    const payout = activity.totalCommunityWeight === 0
        ? 0
        : Number(((weight / activity.totalCommunityWeight) * activity.communityPot).toFixed(2));
    const reward = {
        userId,
        activity,
        calculatedPayout: payout,
        status: "PENDING_DISBURSEMENT",
        createdAt: new Date().toISOString(),
    };

    try {
        await getFirestoreDb().collection("engagement_rewards").add(reward);
        return res.status(201).json(reward);
    } catch (err: any) {
        console.error("/api/arena/engagement error:", err);
        return respondWithFirestoreError(res, err, "Engagement could not be persisted.");
    }
});

const payloadSchema = z.object({
    message: z.string().min(1),
    timestamp: z.string().optional(),
});

app.post("/api/echo", (req: Request, res: Response) => {
    const parseResult = payloadSchema.safeParse(req.body);
    if (!parseResult.success) {
        return res.status(400).json({ error: parseResult.error.format() });
    }

    return res.status(200).json({
        received: parseResult.data,
        serverTime: new Date().toISOString(),
    });
});

// Server-side proxy to the local MCP bridge. Uses MCP_BRIDGE_TOKEN from env.
app.post("/constructor/api/mdrs", async (req: Request, res: Response) => {
    if (!hasConstructorAccess(req)) return res.status(404).end();
    const { functionName, payload, context, sessionId } = req.body || {};
    if (!functionName || typeof functionName !== 'string') {
        return res.status(400).json({ error: 'function_name_required', message: 'Please provide the MDRS functionName.' });
    }

    const bridgeUrl = process.env.BRIDGE_URL ?? 'http://127.0.0.1:9090';
    const token = process.env.MCP_BRIDGE_TOKEN ?? '';

    try {
        // dynamic import to support ts-node/esm runtime resolution
        const { MDRSClient: MDRSClientCtor } = await import('./mdrsClient.js');
        const client = new MDRSClientCtor(bridgeUrl, token);
        const result = await client.executeMDRSFunction({ functionName, payload, context, sessionId });
        return res.json(result);
    } catch (err: any) {
        console.error('Proxy /api/mdrs error:', err);
        return res.status(500).json({ error: 'proxy_failed', message: String(err?.message ?? err) });
    }
});

// Session proxies: create and get session
app.post('/constructor/api/session/create', async (req: Request, res: Response) => {
    if (!hasConstructorAccess(req)) return res.status(404).end();
    const sessionBody = req.body || {};
    const bridgeUrl = process.env.BRIDGE_URL ?? 'http://127.0.0.1:9090';
    const token = process.env.MCP_BRIDGE_TOKEN ?? '';
    try {
        const r = await fetch(`${bridgeUrl}/session/create`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(sessionBody),
        });
        const body = await r.json();
        return res.status(r.status).json(body);
    } catch (err: any) {
        console.error('/api/session/create error', err);
        return res.status(500).json({ error: 'proxy_failed', message: String(err?.message ?? err) });
    }
});

app.get('/constructor/api/session/:id', async (req: Request, res: Response) => {
    if (!hasConstructorAccess(req)) return res.status(404).end();
    const bridgeUrl = process.env.BRIDGE_URL ?? 'http://127.0.0.1:9090';
    const token = process.env.MCP_BRIDGE_TOKEN ?? '';
    try {
        const r = await fetch(`${bridgeUrl}/session/${encodeURIComponent(req.params.id)}`, {
            method: 'GET',
            headers: { Authorization: `Bearer ${token}` },
        });
        const body = await r.json();
        return res.status(r.status).json(body);
    } catch (err: any) {
        console.error('/api/session/:id error', err);
        return res.status(500).json({ error: 'proxy_failed', message: String(err?.message ?? err) });
    }
});

// ============================================
// Fantasy EPL APIs
// ============================================

/**
 * GET /api/fantasy/players
 * Returns all EPL players from Firestore
 */
app.get('/api/fantasy/players', async (req: Request, res: Response) => {
    try {
        let players = await getAvailablePlayersFromFirestore();
        if (players.length === 0) {
            const upstream = await fetch('https://fantasy.premierleague.com/api/bootstrap-static/', {
                headers: { Accept: 'application/json' },
                signal: AbortSignal.timeout(7_000),
            });
            if (upstream.ok) {
                const payload = await upstream.json() as {
                    elements?: Array<Record<string, unknown>>;
                    teams?: Array<{ id: number; name: string; short_name: string }>;
                };
                const teams = new Map((payload.teams || []).map((team) => [team.id, team.short_name || team.name]));
                players = (payload.elements || []).map((player) => ({
                    id: `player_${player.id}`,
                    name: `${String(player.first_name || '')} ${String(player.second_name || '')}`.trim(),
                    firstName: String(player.first_name || ''),
                    lastName: String(player.second_name || ''),
                    position: Number(player.element_type) === 1 ? 'GK' : Number(player.element_type) === 2 ? 'DEF' : Number(player.element_type) === 3 ? 'MID' : 'FW',
                    team: teams.get(Number(player.team)) || 'UNK',
                    teamId: Number(player.team),
                    price: Number(player.now_cost || 0) / 10,
                    selectedByPercent: Number(player.selected_by_percent || 0),
                    chanceOfPlayingNext: player.chance_of_playing_next_round == null ? null : Number(player.chance_of_playing_next_round),
                    form: Number(player.form || 0),
                    pointsPerGame: Number(player.points_per_game || 0),
                    totalPoints: Number(player.total_points || 0),
                    draftedBy: null,
                    draftedAt: null,
                    status: 'AVAILABLE',
                    syncedAt: new Date().toISOString(),
                }));
            }
        }
        return res.status(200).json({
            success: true,
            count: players.length,
            players,
            timestamp: new Date().toISOString()
        });
    } catch (err: any) {
        console.error('/api/fantasy/players error:', err);
        return respondWithFirestoreError(res, err, 'Failed to fetch players');
    }
});

/**
 * POST /constructor/api/fantasy/sync
 * Syncs FPL players from official API to Firestore
 * Constructor-only operation. This path is intentionally absent from public navigation.
 */
app.post('/constructor/api/fantasy/sync', async (req: Request, res: Response) => {
    if (!hasConstructorAccess(req)) return res.status(404).end();
    try {
        const result = await syncPlayersToFirestore();
        return res.status(200).json({
            success: true,
            message: 'Players synced successfully',
            ...result,
            timestamp: new Date().toISOString()
        });
    } catch (err: any) {
        console.error('/api/fantasy/sync error:', err);
        return respondWithFirestoreError(res, err, 'Failed to sync players');
    }
});

app.use("/api/withdrawals", createWithdrawalRouter());

/**
 * POST /api/fantasy/draft
 * Draft a player for a user
 * Body: { playerId: string, userId: string }
 */
app.post('/api/fantasy/draft', async (req: Request, res: Response) => {
    const { playerId } = req.body || {};
    const userId = await requireFirebaseUser(req, res);

    if (!playerId || !userId) {
        return res.status(400).json({
            success: false,
            error: 'Missing playerId or authenticated user'
        });
    }

    try {
        const firestore = getFirestoreDb();

        // Check if player exists and is available
        const playerDoc = await firestore.collection('epl_players').doc(playerId).get();
        if (!playerDoc.exists) {
            return res.status(404).json({
                success: false,
                error: 'Player not found'
            });
        }

        const player = playerDoc.data();
        if (player?.draftedBy) {
            return res.status(409).json({
                success: false,
                error: 'Player already drafted',
                draftedBy: player.draftedBy
            });
        }

        const existingSquad = await firestore.collection('users').doc(userId).collection('drafted_players').get();
        if (existingSquad.size >= 15) {
            return res.status(409).json({ success: false, error: 'squad_limit_reached' });
        }

        const squadValue = existingSquad.docs.reduce((sum, doc) => sum + Number(doc.data().price || 0), 0);
        if (squadValue + Number(player?.price || 0) > 200) {
            return res.status(409).json({ success: false, error: 'budget_exceeded' });
        }

        // Draft the player
        await draftPlayer(playerId, userId);

        // Save user's draft selection
        const userDraftsRef = firestore.collection('users').doc(userId).collection('drafted_players').doc(playerId);
        await userDraftsRef.set({
            playerId,
            playerName: player?.name,
            position: player?.position,
            team: player?.team,
            price: player?.price,
            draftedAt: new Date().toISOString()
        });

        return res.status(200).json({
            success: true,
            message: 'Player drafted successfully',
            player: {
                id: playerId,
                name: player?.name,
                price: player?.price
            }
        });
    } catch (err: any) {
        console.error('/api/fantasy/draft error:', err);
        return respondWithFirestoreError(res, err, 'Failed to draft player');
    }
});

/**
 * POST /api/fantasy/undraft
 * Undraft a player for a user
 * Body: { playerId: string, userId: string }
 */
app.post('/api/fantasy/undraft', async (req: Request, res: Response) => {
    const { playerId } = req.body || {};
    const userId = await requireFirebaseUser(req, res);

    if (!playerId || !userId) {
        return res.status(400).json({
            success: false,
            error: 'Missing playerId or authenticated user'
        });
    }

    try {
        const firestore = getFirestoreDb();
        const playerRef = firestore.collection('epl_players').doc(playerId);
        const playerDoc = await playerRef.get();
        if (!playerDoc.exists || playerDoc.data()?.draftedBy !== userId) {
            return res.status(409).json({ success: false, error: 'player_not_drafted_by_user' });
        }

        // Undraft the player
        await undraftPlayer(playerId);

        // Remove from user's draft selection
        const userDraftsRef = firestore.collection('users').doc(userId).collection('drafted_players').doc(playerId);
        await userDraftsRef.delete();

        return res.status(200).json({
            success: true,
            message: 'Player undrafted successfully'
        });
    } catch (err: any) {
        console.error('/api/fantasy/undraft error:', err);
        return respondWithFirestoreError(res, err, 'Failed to undraft player');
    }
});

/**
 * POST /api/fantasy/transfer
 * Atomically replace one authenticated user's drafted player.
 */
app.post('/api/fantasy/transfer', async (req: Request, res: Response) => {
    const { outgoingPlayerId, incomingPlayerId } = req.body || {};
    const userId = await requireFirebaseUser(req, res);

    if (!outgoingPlayerId || !incomingPlayerId || !userId || outgoingPlayerId === incomingPlayerId) {
        return res.status(400).json({ success: false, error: 'valid_transfer_required' });
    }

    try {
        const firestore = getFirestoreDb();
        const outgoingRef = firestore.collection('epl_players').doc(String(outgoingPlayerId));
        const incomingRef = firestore.collection('epl_players').doc(String(incomingPlayerId));
        const outgoingDraftRef = firestore.collection('users').doc(userId).collection('drafted_players').doc(String(outgoingPlayerId));
        const incomingDraftRef = firestore.collection('users').doc(userId).collection('drafted_players').doc(String(incomingPlayerId));

        await firestore.runTransaction(async (transaction) => {
            const [outgoingDoc, incomingDoc, outgoingDraftDoc, incomingDraftDoc] = await Promise.all([
                transaction.get(outgoingRef),
                transaction.get(incomingRef),
                transaction.get(outgoingDraftRef),
                transaction.get(incomingDraftRef),
            ]);
            const outgoing = outgoingDoc.data();
            const incoming = incomingDoc.data();
            if (!outgoingDoc.exists || !incomingDoc.exists || !outgoing || !incoming) throw new Error('player_not_found');
            if (!outgoingDraftDoc.exists || outgoing?.draftedBy !== userId) throw new Error('outgoing_not_owned');
            if (incoming?.draftedBy) throw new Error('incoming_unavailable');

            const squadSnapshot = await transaction.get(firestore.collection('users').doc(userId).collection('drafted_players'));
            const squadValue = squadSnapshot.docs.reduce((sum, doc) => sum + Number(doc.data().price || 0), 0);
            const replacementBudget = squadValue - Number(outgoing.price || 0) + Number(incoming.price || 0);
            if (replacementBudget > 200) throw new Error('budget_exceeded');

            transaction.update(outgoingRef, { draftedBy: null, draftedAt: null, status: 'AVAILABLE' });
            transaction.update(incomingRef, { draftedBy: userId, draftedAt: new Date().toISOString(), status: 'DRAFTED' });
            transaction.delete(outgoingDraftRef);
            transaction.set(incomingDraftRef, {
                playerId: String(incomingPlayerId),
                playerName: incoming.name,
                position: incoming.position,
                team: incoming.team,
                price: incoming.price,
                draftedAt: new Date().toISOString(),
            });
        });

        return res.status(200).json({ success: true, outgoingPlayerId, incomingPlayerId });
    } catch (err: any) {
        const errorCode = String(err?.message || '');
        const knownErrors = new Set(['player_not_found', 'outgoing_not_owned', 'incoming_unavailable', 'budget_exceeded']);
        if (knownErrors.has(errorCode)) return res.status(409).json({ success: false, error: errorCode });
        console.error('/api/fantasy/transfer error:', err);
        return respondWithFirestoreError(res, err, 'Failed to transfer player');
    }
});

async function sendAuthenticatedSquad(req: Request, res: Response, userId: string) {
    try {
        const firestore = getFirestoreDb();
        const draftedSnapshot = await firestore
            .collection('users')
            .doc(userId)
            .collection('drafted_players')
            .get();

        const squad: any[] = [];
        draftedSnapshot.forEach(doc => {
            squad.push(doc.data());
        });

        const totalValue = squad.reduce((sum, p) => sum + p.price, 0);

        return res.status(200).json({
            success: true,
            userId,
            squad,
            count: squad.length,
            totalValue: totalValue.toFixed(1),
            budgetRemaining: (200 - totalValue).toFixed(1)
        });
    } catch (err: any) {
        console.error('/api/fantasy/me/squad error:', err);
        return respondWithFirestoreError(res, err, 'Failed to fetch squad');
    }
}

/**
 * GET /api/fantasy/me/squad
 * Get the authenticated user's drafted squad.
 */
app.get('/api/fantasy/me/squad', async (req: Request, res: Response) => {
    const authenticatedUserId = await requireFirebaseUser(req, res);
    if (!authenticatedUserId) return;
    return sendAuthenticatedSquad(req, res, authenticatedUserId);
});

// Initialize Firebase on startup (optional)
// Uncomment if you want automatic Firebase initialization
/*
try {
    initializeFirebase();
    console.log('Firebase initialized on server startup');
} catch (err) {
    console.warn('Firebase initialization deferred (will initialize on first API call)');
}
*/

app.get("/constructor/mdrs-ui", (req: Request, res: Response) => {
    if (!hasConstructorAccess(req)) return res.status(404).end();
    res.type("text/html").send(`<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Local MDRS Designer</title>
    <style>
        body { font-family: Inter, system-ui, sans-serif; margin: 0; padding: 1.5rem; background: #0f172a; color: #e2e8f0; }
        .container { max-width: 980px; margin: 0 auto; }
        h1 { margin-bottom: 0.5rem; }
        .panel { background: #111827; border: 1px solid #334155; border-radius: 16px; padding: 1.25rem; margin-bottom: 1rem; }
        label { display: block; margin-top: 1rem; font-weight: 600; color: #cbd5e1; }
        input, textarea, select { width: 100%; border: 1px solid #334155; border-radius: 12px; background: #0f172a; color: #e2e8f0; padding: 0.75rem; margin-top: 0.5rem; font: inherit; }
        textarea { min-height: 140px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace; }
        button { margin-top: 1rem; border: none; border-radius: 999px; background: #38bdf8; color: #0f172a; font-weight: 700; padding: 0.9rem 1.4rem; cursor: pointer; }
        button:hover { background: #0ea5e9; }
        pre { background: #020617; color: #cbd5e1; padding: 1rem; border-radius: 14px; overflow-x: auto; max-height: 420px; }
        .subtitle { color: #94a3b8; margin-top: 0; }
    </style>
</head>
<body>
    <div class="container">
        <h1>Local MDRS Designer</h1>
        <p class="subtitle">Run MDRS functions using the local MCP bridge and preview the result instantly.</p>

        <div class="panel">
            <label for="bridgeUrl">Bridge URL</label>
            <input id="bridgeUrl" value="http://127.0.0.1:9090" />

            <label for="token">Access token</label>
            <input id="token" placeholder="Server-managed" value="" readonly />

            <label for="functionName">MDRS Function</label>
            <select id="functionName">
                <option value="machine-driven-reality-synthesis">machine-driven-reality-synthesis</option>
                <option value="multimodal-dynamic-reality-synthesis">multimodal-dynamic-reality-synthesis</option>
            </select>

            <label for="payload">Payload (JSON)</label>
            <textarea id="payload">{
    "input": "Design a collaborative local IDE-style MCP bridge with session awareness.",
    "mode": "architect"
}</textarea>

            <label for="context">Context (JSON)</label>
            <textarea id="context">{
    "user": "developer",
    "purpose": "show design output"
}</textarea>

            <label for="sessionId">Session ID (optional)</label>
            <input id="sessionId" placeholder="session id to preserve workflow state" />

            <button id="runButton">Run MDRS</button>
        </div>

        <div class="panel">
            <h2>Result</h2>
            <pre id="output">Press Run MDRS to execute and display the response.</pre>
        </div>
    </div>

    <script>
        const output = document.getElementById("output");
        const runButton = document.getElementById("runButton");
        const bridgeUrlInput = document.getElementById("bridgeUrl");
        const tokenInput = document.getElementById("token");
        const functionNameInput = document.getElementById("functionName");
        const payloadInput = document.getElementById("payload");
        const contextInput = document.getElementById("context");
        const sessionIdInput = document.getElementById("sessionId");

        // Session helpers
        const createSessionBtn = document.createElement('button');
        createSessionBtn.textContent = 'Create Session';
        createSessionBtn.style.marginLeft = '0.5rem';
        const sessionRow = sessionIdInput.parentElement;
        if (sessionRow) sessionRow.appendChild(createSessionBtn);

        createSessionBtn.addEventListener('click', async () => {
            try {
                const resp = await fetch('/constructor/api/session/create', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name: 'ui-session', context: { createdBy: 'mdrs-ui' } }),
                });
                const body = await resp.json();
                if (body && body.id) {
                    sessionIdInput.value = body.id;
                    localStorage.setItem('mdrs.sessionId', body.id);
                } else if (body && body.sessionId) {
                    sessionIdInput.value = body.sessionId;
                    localStorage.setItem('mdrs.sessionId', body.sessionId);
                }
            } catch (e) {
                output.textContent = 'Failed to create session: ' + String(e);
            }
        });

        // Restore saved session
        const saved = localStorage.getItem('mdrs.sessionId');
        if (saved) sessionIdInput.value = saved;

        runButton.addEventListener("click", async () => {
            output.textContent = "Running MDRS...";
            let payload;
            let context;
            try {
                payload = JSON.parse(payloadInput.value);
                context = JSON.parse(contextInput.value);
            } catch (err) {
                output.textContent = "JSON parsing error: " + (err instanceof Error ? err.message : String(err));
                return;
            }

            const request = {
                functionName: functionNameInput.value,
                payload,
                context,
                sessionId: sessionIdInput.value || undefined,
            };

            try {
                const response = await fetch('/constructor/api/mdrs', {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(request),
                });

                const body = await response.json();
                // Pretty render
                const parts = [];
                parts.push('Function: ' + (body.functionName || request.functionName));
                if (body.result && body.result.summary) parts.push('Summary: ' + body.result.summary);
                if (body.result && body.result.payload) parts.push('Payload:\\n' + JSON.stringify(body.result.payload, null, 2));
                if (!body.result && body.payload) parts.push('Payload:\\n' + JSON.stringify(body.payload, null, 2));
                parts.push('Success: ' + body.success);
                parts.push('Timestamp: ' + (body.timestamp || ''));
                output.textContent = parts.join('\\n\\n');

                if (body.sessionId) {
                    sessionIdInput.value = body.sessionId;
                    localStorage.setItem('mdrs.sessionId', body.sessionId);
                }
            } catch (err) {
                output.textContent = "Request failed: " + (err instanceof Error ? err.message : String(err));
            }
        });
    </script>
</body>
</html>
`);
});

app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
        return next(err);
    }

    if (err && typeof err === "object" && "type" in err && err.type === "entity.parse.failed") {
        console.warn("JSON parse error from client");
        return res.status(400).json({ error: "invalid_json" });
    }

    console.error("Unhandled error:", err);
    return res.status(500).json({ error: "internal_server_error" });
});

function respondWithFirestoreError(res: Response, err: unknown, fallbackMessage: string): Response {
    const message = err instanceof Error ? err.message : String(err);
    const normalized = message.toLowerCase();
    const status = isFirestoreAvailabilityIssue(normalized) ? 503 : 500;
    const error = status === 503 ? "firestore_unavailable" : "request_failed";

    return res.status(status).json({
        success: false,
        error,
        message: message || fallbackMessage,
    });
}

function isFirestoreAvailabilityIssue(message: string): boolean {
    return /firestore .*failed|failed to initialize firebase|firebase_credentials|google_application_credentials|permission-denied|unavailable|deadline-exceeded|no firebase app/.test(message);
}

app.listen(port, () => {
    console.log(`Express server listening on http://localhost:${port}`);
    // List registered routes for debugging
    try {
        const routes: string[] = [];
        // @ts-ignore access private stack for quick debug
        app._router.stack.forEach((layer: any) => {
            if (layer.route && layer.route.path) {
                const methods = Object.keys(layer.route.methods).join(',').toUpperCase();
                routes.push(`${methods} ${layer.route.path}`);
            }
        });
        console.log('Registered routes:\n' + routes.join('\n'));
    } catch (e) {
        console.warn('Failed to enumerate routes', e);
    }
});
