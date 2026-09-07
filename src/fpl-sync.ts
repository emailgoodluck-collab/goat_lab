import { getFirestoreDb } from './firebase-admin.js';

interface FPLPlayer {
    id: number;
    first_name: string;
    second_name: string;
    element_type: number;
    team: number;
    now_cost: number;
    selected_by_percent: string;
    chance_of_playing_next_round: number | null;
    form: string;
    points_per_game: string;
    total_points: number;
}

interface FPLBootstrapResponse {
    elements: FPLPlayer[];
    teams: Array<{ id: number; name: string; short_name: string }>;
}

interface FirestorePlayer {
    id: string;
    name: string;
    firstName: string;
    lastName: string;
    position: string;
    team: string;
    teamId: number;
    price: number; // in millions (now_cost / 10)
    selectedByPercent: number;
    chanceOfPlayingNext: number | null;
    form: number;
    pointsPerGame: number;
    totalPoints: number;
    draftedBy: string | null; // User ID who drafted this player
    draftedAt: string | null; // ISO timestamp
    status: string; // 'AVAILABLE' | 'DRAFTED' | 'INJURED'
    syncedAt: string; // ISO timestamp when synced from FPL
}

class FirestoreOperationError extends Error {
    readonly operation: string;
    readonly retriable: boolean;

    constructor(operation: string, message: string, retriable = true) {
        super(`Firestore ${operation} failed: ${message}`);
        this.name = 'FirestoreOperationError';
        this.operation = operation;
        this.retriable = retriable;
    }
}

const TEAM_NAMES: Record<number, string> = {
    1: 'ARS', 2: 'AVL', 3: 'BOU', 4: 'BRE',
    5: 'CHE', 6: 'CRY', 7: 'EVE', 8: 'FUL',
    9: 'IPS', 10: 'LEI', 11: 'LIV', 12: 'MCI',
    13: 'MUN', 14: 'NEW', 15: 'NFO', 16: 'SOU',
    17: 'TOT', 18: 'WHU', 19: 'WOL', 20: 'BHA'
};

function mapPosition(elementType: number): string {
    const map: Record<number, string> = {
        1: 'GK',
        2: 'DEF',
        3: 'MID',
        4: 'FW'
    };
    return map[elementType] || 'DEF';
}

/**
 * Fetch players from official FPL API
 */
async function fetchFromFPLAPI(): Promise<FPLPlayer[]> {
    try {
        const response = await fetch('https://fantasy.premierleague.com/api/bootstrap-static/');
        if (!response.ok) throw new Error(`FPL API error: ${response.status}`);

        const data: FPLBootstrapResponse = await response.json();
        const teamNames = new Map(data.teams.map((team) => [team.id, team.short_name || team.name]));
        const players = data.elements.map((player) => ({ ...player, team_name: teamNames.get(player.team) || 'UNK' }));
        console.log(`✓ Fetched ${players.length} players from FPL API`);
        return players;
    } catch (error) {
        console.error('FPL API fetch error:', error);
        throw new Error(`FPL API fetch failed: ${String((error as Error)?.message ?? error)}`);
    }
}

/**
 * Sync FPL players to Firestore "epl_players" collection
 */
export async function syncPlayersToFirestore(): Promise<{
    synced: number;
    updated: number;
    errors: string[];
}> {
    try {
        console.log('Starting FPL → Firestore sync...');

        const fplPlayers = await fetchFromFPLAPI();
        const firestore = getFirestoreDb();
        const playersRef = firestore.collection('epl_players');

        let synced = 0;
        let updated = 0;
        const errors: string[] = [];

        const now = new Date().toISOString();

        // Read existing draft state in parallel, then commit in Firestore-sized batches.
        const prepared = await Promise.all(fplPlayers.map(async (fplPlayer) => {
            try {
                const docId = `player_${fplPlayer.id}`;
                const existingDoc = await playersRef.doc(docId).get();
                const existing = existingDoc.data() as Partial<FirestorePlayer> | undefined;
                const firestorePlayer: FirestorePlayer = {
                    id: docId,
                    name: `${fplPlayer.first_name} ${fplPlayer.second_name}`,
                    firstName: fplPlayer.first_name,
                    lastName: fplPlayer.second_name,
                    position: mapPosition(fplPlayer.element_type),
                    team: (fplPlayer as FPLPlayer & { team_name?: string }).team_name || TEAM_NAMES[fplPlayer.team] || 'UNK',
                    teamId: fplPlayer.team,
                    price: fplPlayer.now_cost / 10,
                    selectedByPercent: parseFloat(fplPlayer.selected_by_percent) || 0,
                    chanceOfPlayingNext: fplPlayer.chance_of_playing_next_round,
                    form: parseFloat(fplPlayer.form) || 0,
                    pointsPerGame: parseFloat(fplPlayer.points_per_game) || 0,
                    totalPoints: fplPlayer.total_points,
                    draftedBy: existing?.draftedBy || null, // Preserve draft status
                    draftedAt: existing?.draftedAt || null,
                    status: existing?.status || 'AVAILABLE',
                    syncedAt: now
                };

                return { docId, firestorePlayer, exists: existingDoc.exists };
            } catch (err) {
                errors.push(`Player ${fplPlayer.id}: ${String(err)}`);
                return null;
            }
        }));

        for (let offset = 0; offset < prepared.length; offset += 450) {
            const batch = firestore.batch();
            prepared.slice(offset, offset + 450).forEach((entry) => {
                if (entry) batch.set(playersRef.doc(entry.docId), entry.firestorePlayer, { merge: true });
            });
            await batch.commit();
        }
        prepared.forEach((entry) => {
            if (entry?.exists) updated++;
            else if (entry) synced++;
        });

        console.log(`✓ Sync complete: ${synced} new, ${updated} updated, ${errors.length} errors`);
        return { synced, updated, errors };
    } catch (error) {
        console.error('FPL sync error:', error);
        throw normalizeFirestoreOperationError('sync', error);
    }
}

/**
 * Get all available players from Firestore
 */
export async function getAvailablePlayersFromFirestore(): Promise<FirestorePlayer[]> {
    try {
        const firestore = getFirestoreDb();
        const snapshot = await firestore.collection('epl_players').get();

        const players: FirestorePlayer[] = [];
        snapshot.forEach(doc => {
            players.push(doc.data() as FirestorePlayer);
        });

        return players.sort((a, b) => {
            // Sort by position, then by price desc
            const posOrder = { 'GK': 1, 'DEF': 2, 'MID': 3, 'FW': 4 };
            if (posOrder[a.position as keyof typeof posOrder] !== posOrder[b.position as keyof typeof posOrder]) {
                return posOrder[a.position as keyof typeof posOrder] - posOrder[b.position as keyof typeof posOrder];
            }
            return b.price - a.price;
        });
    } catch (error) {
        console.error('Error fetching players from Firestore:', error);
        throw normalizeFirestoreOperationError('fetch players', error);
    }
}

/**
 * Draft a player (mark as drafted by a user)
 */
export async function draftPlayer(playerId: string, userId: string): Promise<void> {
    try {
        const firestore = getFirestoreDb();
        await firestore.collection('epl_players').doc(playerId).update({
            draftedBy: userId,
            draftedAt: new Date().toISOString(),
            status: 'DRAFTED'
        });
        console.log(`✓ Player ${playerId} drafted by ${userId}`);
    } catch (error) {
        console.error('Draft error:', error);
        throw normalizeFirestoreOperationError(`draft player ${playerId}`, error);
    }
}

/**
 * Undraft a player
 */
export async function undraftPlayer(playerId: string): Promise<void> {
    try {
        const firestore = getFirestoreDb();
        await firestore.collection('epl_players').doc(playerId).update({
            draftedBy: null,
            draftedAt: null,
            status: 'AVAILABLE'
        });
        console.log(`✓ Player ${playerId} undrafted`);
    } catch (error) {
        console.error('Undraft error:', error);
        throw normalizeFirestoreOperationError(`undraft player ${playerId}`, error);
    }
}

function normalizeFirestoreOperationError(operation: string, error: unknown): Error {
    const message = error instanceof Error ? error.message : String(error);
    const retriable = isLikelyFirestoreInfraError(message);
    return new FirestoreOperationError(operation, message, retriable);
}

function isLikelyFirestoreInfraError(message: string): boolean {
    return /FIREBASE_CREDENTIALS|GOOGLE_APPLICATION_CREDENTIALS|permission-denied|unavailable|deadline-exceeded|failed to initialize firebase|no firebase app/i.test(message);
}
