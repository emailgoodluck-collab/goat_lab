import { Pool, type PoolClient, type QueryResultRow } from "pg";
import {
    SQUAD_BUDGET,
    validateConfirmedSquad,
    validateSquadAddition,
    type SquadPlayer,
} from "./fantasy-rules.js";

export interface FantasyPlayerRecord extends SquadPlayer {
    name: string;
    firstName: string;
    lastName: string;
    teamId: number;
    selectedByPercent: number;
    chanceOfPlayingNext: number | null;
    form: number;
    pointsPerGame: number;
    totalPoints: number;
    draftedBy: string | null;
    draftedAt: string | null;
    status: "AVAILABLE" | "DRAFTED";
    syncedAt: string;
}

export interface FantasyPlayerInput {
    id: string;
    fplId: number;
    name: string;
    firstName: string;
    lastName: string;
    position: string;
    team: string;
    teamId: number;
    price: number;
    selectedByPercent: number;
    chanceOfPlayingNext: number | null;
    form: number;
    pointsPerGame: number;
    totalPoints: number;
}

export interface FantasyGameweekPick {
    gameweekKey: string;
    playerIds: string[];
    startingPlayerIds: string[];
    formation: string;
    captainId: string;
    status: "confirmed" | "unconfirmed";
    confirmedAt: string | null;
}

export interface ConfirmedStartingPlayer {
    userId: string;
    playerId: string;
    fplPlayerId: number;
    isCaptain: boolean;
}

export interface ArchivedGameweek {
    gameweek: number;
    gameweekName: string;
    playerCount: number;
    importedAt: string;
}

export interface ArchivedPlayerScore {
    fplPlayerId: number;
    totalPoints: number;
}

interface PlayerRow extends QueryResultRow {
    id: string;
    name: string;
    first_name: string;
    last_name: string;
    position: string;
    team: string;
    team_id: number;
    price: string | number;
    selected_by_percent: string | number;
    chance_of_playing_next: number | null;
    form: string | number;
    points_per_game: string | number;
    total_points: number;
    drafted_by: string | null;
    drafted_at: Date | string | null;
    synced_at: Date | string;
}

const GAMEWEEK_KEY = process.env.FANTASY_GAMEWEEK_KEY?.trim() || "current";
const PLAYER_BATCH_SIZE = 250;
const PLAYER_PARAMETER_COUNT = 14;
let pool: Pool | undefined;

function getPool(): Pool {
    if (pool) return pool;
    const connectionString = process.env.DATABASE_URL?.trim();
    if (!connectionString) {
        throw new Error("DATABASE_URL is required for the Goal Diggers fantasy SQL registry.");
    }

    pool = new Pool({
        connectionString,
        ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined,
        max: Number(process.env.DATABASE_POOL_MAX || 10),
        connectionTimeoutMillis: 5_000,
        idleTimeoutMillis: 30_000,
    });
    pool.on("error", (error) => {
        console.error("Idle Goal Diggers SQL connection error:", error);
    });
    return pool;
}

async function inTransaction<T>(operation: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await getPool().connect();
    try {
        await client.query("BEGIN");
        const result = await operation(client);
        await client.query("COMMIT");
        return result;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
}

async function lockUser(client: PoolClient, userId: string): Promise<void> {
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`gdf:${userId}`]);
}

async function invalidatePick(client: PoolClient, userId: string): Promise<void> {
    await client.query(
        `UPDATE fantasy_gameweek_picks
         SET status = 'unconfirmed', updated_at = now()
         WHERE user_id = $1 AND gameweek_key = $2 AND status = 'confirmed'`,
        [userId, GAMEWEEK_KEY],
    );
}

function mapPlayer(row: PlayerRow): FantasyPlayerRecord {
    return {
        id: row.id,
        name: row.name,
        firstName: row.first_name,
        lastName: row.last_name,
        position: row.position,
        team: row.team,
        teamId: row.team_id,
        price: Number(row.price),
        selectedByPercent: Number(row.selected_by_percent),
        chanceOfPlayingNext: row.chance_of_playing_next,
        form: Number(row.form),
        pointsPerGame: Number(row.points_per_game),
        totalPoints: row.total_points,
        draftedBy: row.drafted_by,
        draftedAt: row.drafted_at ? new Date(row.drafted_at).toISOString() : null,
        status: row.drafted_by ? "DRAFTED" : "AVAILABLE",
        syncedAt: new Date(row.synced_at).toISOString(),
    };
}

function toSquadPlayer(row: Pick<PlayerRow, "id" | "position" | "team" | "price">): SquadPlayer {
    return { id: row.id, position: row.position, team: row.team, price: Number(row.price) };
}

function sqlErrorCode(error: unknown): string | undefined {
    return error && typeof error === "object" && "code" in error
        ? String(error.code)
        : undefined;
}

export async function syncFantasyPlayers(players: FantasyPlayerInput[]): Promise<{ synced: number; updated: number }> {
    if (players.length === 0) throw new Error("The FPL feed returned no players.");

    return inTransaction(async (client) => {
        const ids = players.map((player) => player.id);
        const existing = await client.query<{ id: string }>(
            "SELECT id FROM fantasy_players WHERE id = ANY($1::text[])",
            [ids],
        );
        const existingIds = new Set(existing.rows.map((row) => row.id));
        let synced = 0;
        let updated = 0;

        for (let offset = 0; offset < players.length; offset += PLAYER_BATCH_SIZE) {
            const batch = players.slice(offset, offset + PLAYER_BATCH_SIZE);
            const values: unknown[] = [];
            const tuples = batch.map((player, index) => {
                const base = index * PLAYER_PARAMETER_COUNT;
                values.push(
                    player.id,
                    player.fplId,
                    player.name,
                    player.firstName,
                    player.lastName,
                    player.position,
                    player.team,
                    player.teamId,
                    player.price,
                    player.selectedByPercent,
                    player.chanceOfPlayingNext,
                    player.form,
                    player.pointsPerGame,
                    player.totalPoints,
                );
                return `(${Array.from({ length: PLAYER_PARAMETER_COUNT }, (_, column) => `$${base + column + 1}`).join(", ")})`;
            });

            await client.query(
                `INSERT INTO fantasy_players (
                    id, fpl_player_id, name, first_name, last_name, position, team, team_id,
                    price, selected_by_percent, chance_of_playing_next, form, points_per_game, total_points
                 ) VALUES ${tuples.join(", ")}
                 ON CONFLICT (id) DO UPDATE SET
                    fpl_player_id = EXCLUDED.fpl_player_id,
                    name = EXCLUDED.name,
                    first_name = EXCLUDED.first_name,
                    last_name = EXCLUDED.last_name,
                    position = EXCLUDED.position,
                    team = EXCLUDED.team,
                    team_id = EXCLUDED.team_id,
                    price = EXCLUDED.price,
                    selected_by_percent = EXCLUDED.selected_by_percent,
                    chance_of_playing_next = EXCLUDED.chance_of_playing_next,
                    form = EXCLUDED.form,
                    points_per_game = EXCLUDED.points_per_game,
                    total_points = EXCLUDED.total_points,
                    synced_at = now()`,
                values,
            );
        }

        for (const player of players) {
            if (existingIds.has(player.id)) updated++;
            else synced++;
        }
        return { synced, updated };
    });
}

export async function listFantasyPlayers(): Promise<FantasyPlayerRecord[]> {
    const result = await getPool().query<PlayerRow>(
        `SELECT p.*, s.user_id AS drafted_by, s.drafted_at
         FROM fantasy_players p
         LEFT JOIN fantasy_squad_players s ON s.player_id = p.id
         ORDER BY CASE p.position WHEN 'GK' THEN 1 WHEN 'DEF' THEN 2 WHEN 'MID' THEN 3 ELSE 4 END,
                  p.price DESC, p.name`,
    );
    return result.rows.map(mapPlayer);
}

export async function draftFantasyPlayer(userId: string, playerId: string): Promise<FantasyPlayerRecord> {
    return inTransaction(async (client) => {
        await lockUser(client, userId);
        const playerResult = await client.query<PlayerRow>(
            `SELECT p.*, s.user_id AS drafted_by, s.drafted_at
             FROM fantasy_players p
             LEFT JOIN fantasy_squad_players s ON s.player_id = p.id
             WHERE p.id = $1
             FOR UPDATE OF p`,
            [playerId],
        );
        const player = playerResult.rows[0];
        if (!player) throw new Error("player_not_found");
        if (player.drafted_by) throw new Error(player.drafted_by === userId ? "player_already_in_squad" : "player_unavailable");

        const squadResult = await client.query<PlayerRow>(
            `SELECT p.*, s.user_id AS drafted_by, s.drafted_at
             FROM fantasy_squad_players s
             JOIN fantasy_players p ON p.id = s.player_id
             WHERE s.user_id = $1
             ORDER BY p.id`,
            [userId],
        );
        const issue = validateSquadAddition(
            squadResult.rows.map(toSquadPlayer),
            toSquadPlayer(player),
        );
        if (issue) throw new Error(issue);

        const draftedAt = new Date().toISOString();
        try {
            await client.query(
                "INSERT INTO fantasy_squad_players (user_id, player_id, drafted_at) VALUES ($1, $2, $3)",
                [userId, playerId, draftedAt],
            );
        } catch (error) {
            if (sqlErrorCode(error) === "23505") throw new Error("player_unavailable");
            throw error;
        }
        await invalidatePick(client, userId);
        return mapPlayer({ ...player, drafted_by: userId, drafted_at: draftedAt });
    });
}

export async function undraftFantasyPlayer(userId: string, playerId: string): Promise<void> {
    await inTransaction(async (client) => {
        await lockUser(client, userId);
        const result = await client.query(
            "DELETE FROM fantasy_squad_players WHERE user_id = $1 AND player_id = $2 RETURNING player_id",
            [userId, playerId],
        );
        if (result.rowCount !== 1) throw new Error("player_not_drafted_by_user");
        await invalidatePick(client, userId);
    });
}

export async function clearFantasySquad(userId: string): Promise<number> {
    return inTransaction(async (client) => {
        await lockUser(client, userId);
        const result = await client.query(
            "DELETE FROM fantasy_squad_players WHERE user_id = $1",
            [userId],
        );
        const deletedCount = result.rowCount ?? 0;
        await invalidatePick(client, userId);
        return deletedCount;
    });
}

export async function transferFantasyPlayer(
    userId: string,
    outgoingPlayerId: string,
    incomingPlayerId: string,
): Promise<void> {
    await inTransaction(async (client) => {
        await lockUser(client, userId);
        const playerResult = await client.query<PlayerRow>(
            `SELECT p.*, s.user_id AS drafted_by, s.drafted_at
             FROM fantasy_players p
             LEFT JOIN fantasy_squad_players s ON s.player_id = p.id
             WHERE p.id = ANY($1::text[])
             ORDER BY p.id
             FOR UPDATE OF p`,
            [[outgoingPlayerId, incomingPlayerId]],
        );
        const players = new Map(playerResult.rows.map((player) => [player.id, player]));
        const outgoing = players.get(outgoingPlayerId);
        const incoming = players.get(incomingPlayerId);
        if (!outgoing || !incoming) throw new Error("player_not_found");
        if (outgoing.drafted_by !== userId) throw new Error("outgoing_not_owned");
        if (incoming.drafted_by) throw new Error("incoming_unavailable");

        const squadResult = await client.query<PlayerRow>(
            `SELECT p.*, s.user_id AS drafted_by, s.drafted_at
             FROM fantasy_squad_players s
             JOIN fantasy_players p ON p.id = s.player_id
             WHERE s.user_id = $1 AND s.player_id <> $2
             ORDER BY p.id`,
            [userId, outgoingPlayerId],
        );
        const issue = validateSquadAddition(
            squadResult.rows.map(toSquadPlayer),
            toSquadPlayer(incoming),
        );
        if (issue) throw new Error(issue);

        await client.query(
            "DELETE FROM fantasy_squad_players WHERE user_id = $1 AND player_id = $2",
            [userId, outgoingPlayerId],
        );
        try {
            await client.query(
                "INSERT INTO fantasy_squad_players (user_id, player_id) VALUES ($1, $2)",
                [userId, incomingPlayerId],
            );
        } catch (error) {
            if (sqlErrorCode(error) === "23505") throw new Error("incoming_unavailable");
            throw error;
        }
        await invalidatePick(client, userId);
    });
}

export async function getFantasySquad(userId: string): Promise<{
    squad: Array<FantasyPlayerRecord & { playerId: string }>;
    count: number;
    totalValue: string;
    budgetRemaining: string;
    gameweekPick: FantasyGameweekPick | null;
}> {
    const [squadResult, pickResult] = await Promise.all([
        getPool().query<PlayerRow>(
            `SELECT p.*, s.user_id AS drafted_by, s.drafted_at
             FROM fantasy_squad_players s
             JOIN fantasy_players p ON p.id = s.player_id
             WHERE s.user_id = $1
             ORDER BY CASE p.position WHEN 'GK' THEN 1 WHEN 'DEF' THEN 2 WHEN 'MID' THEN 3 ELSE 4 END,
                      p.price DESC, p.name`,
            [userId],
        ),
        getPool().query<{
            gameweek_key: string;
            player_ids: string[];
            starting_player_ids: string[];
            formation: string;
            captain_id: string;
            status: "confirmed" | "unconfirmed";
            confirmed_at: Date | string | null;
        }>(
            `SELECT gameweek_key, player_ids, starting_player_ids, formation, captain_id, status, confirmed_at
             FROM fantasy_gameweek_picks
             WHERE user_id = $1 AND gameweek_key = $2`,
            [userId, GAMEWEEK_KEY],
        ),
    ]);
    const squad = squadResult.rows.map((row) => ({ ...mapPlayer(row), playerId: row.id }));
    const totalValue = squad.reduce((total, player) => total + player.price, 0);
    const row = pickResult.rows[0];
    const gameweekPick = row ? {
        gameweekKey: row.gameweek_key,
        playerIds: row.player_ids,
        startingPlayerIds: row.starting_player_ids,
        formation: row.formation,
        captainId: row.captain_id,
        status: row.status,
        confirmedAt: row.confirmed_at ? new Date(row.confirmed_at).toISOString() : null,
    } : null;

    return {
        squad,
        count: squad.length,
        totalValue: totalValue.toFixed(1),
        budgetRemaining: (SQUAD_BUDGET - totalValue).toFixed(1),
        gameweekPick,
    };
}

export async function listConfirmedStartingPlayers(): Promise<ConfirmedStartingPlayer[]> {
    const result = await getPool().query<{
        user_id: string;
        player_id: string;
        fpl_player_id: number;
        is_captain: boolean;
    }>(
        `SELECT pick.user_id, starter.player_id, player.fpl_player_id,
                (pick.captain_id = starter.player_id) AS is_captain
         FROM fantasy_gameweek_picks pick
         CROSS JOIN LATERAL unnest(pick.starting_player_ids) AS starter(player_id)
         JOIN fantasy_players player ON player.id = starter.player_id
         WHERE pick.gameweek_key = $1 AND pick.status = 'confirmed'
         ORDER BY pick.user_id, starter.player_id`,
        [GAMEWEEK_KEY],
    );

    return result.rows.map((row) => ({
        userId: row.user_id,
        playerId: row.player_id,
        fplPlayerId: row.fpl_player_id,
        isCaptain: row.is_captain,
    }));
}

export async function listArchivedGameweeks(): Promise<ArchivedGameweek[]> {
    const result = await getPool().query<{
        gameweek: number;
        gameweek_name: string;
        player_count: number;
        imported_at: Date | string;
    }>(
        `SELECT gameweek, gameweek_name, COUNT(*)::int AS player_count, MAX(imported_at) AS imported_at
         FROM fpl_gameweek_player_scores
         GROUP BY gameweek, gameweek_name
         ORDER BY gameweek DESC`,
    );

    return result.rows.map((row) => ({
        gameweek: row.gameweek,
        gameweekName: row.gameweek_name,
        playerCount: row.player_count,
        importedAt: new Date(row.imported_at).toISOString(),
    }));
}

export async function getArchivedGameweekScores(gameweek: number): Promise<ArchivedPlayerScore[]> {
    const result = await getPool().query<{
        fpl_player_id: number;
        total_points: number;
    }>(
        `SELECT fpl_player_id, total_points
         FROM fpl_gameweek_player_scores
         WHERE gameweek = $1
         ORDER BY fpl_player_id`,
        [gameweek],
    );

    return result.rows.map((row) => ({
        fplPlayerId: row.fpl_player_id,
        totalPoints: row.total_points,
    }));
}

export async function confirmFantasySquad(
    userId: string,
    playerIds: string[],
    startingPlayerIds: string[],
    formation: string,
    captainId: string,
): Promise<string> {
    return inTransaction(async (client) => {
        await lockUser(client, userId);
        const squadResult = await client.query<PlayerRow>(
            `SELECT p.*, s.user_id AS drafted_by, s.drafted_at
             FROM fantasy_squad_players s
             JOIN fantasy_players p ON p.id = s.player_id
             WHERE s.user_id = $1
             ORDER BY p.id
             FOR UPDATE OF p`,
            [userId],
        );
        const currentSquad = squadResult.rows.map(toSquadPlayer);
        const selectedIds = new Set(playerIds);
        if (selectedIds.size !== currentSquad.length || currentSquad.some((player) => !selectedIds.has(player.id))) {
            throw new Error("squad_must_match_drafted_players");
        }
        const issue = validateConfirmedSquad(currentSquad, startingPlayerIds, formation, captainId);
        if (issue) throw new Error(issue);

        const confirmedAt = new Date().toISOString();
        await client.query(
            `INSERT INTO fantasy_gameweek_picks (
                user_id, gameweek_key, player_ids, starting_player_ids, formation,
                captain_id, status, confirmed_at, updated_at
             ) VALUES ($1, $2, $3, $4, $5, $6, 'confirmed', $7, $7)
             ON CONFLICT (user_id, gameweek_key) DO UPDATE SET
                player_ids = EXCLUDED.player_ids,
                starting_player_ids = EXCLUDED.starting_player_ids,
                formation = EXCLUDED.formation,
                captain_id = EXCLUDED.captain_id,
                status = 'confirmed',
                confirmed_at = EXCLUDED.confirmed_at,
                updated_at = EXCLUDED.updated_at`,
            [userId, GAMEWEEK_KEY, playerIds, startingPlayerIds, formation, captainId, confirmedAt],
        );
        return confirmedAt;
    });
}

export async function closeFantasySqlPool(): Promise<void> {
    if (!pool) return;
    const activePool = pool;
    pool = undefined;
    await activePool.end();
}
