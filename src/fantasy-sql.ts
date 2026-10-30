import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { randomUUID } from "node:crypto";
import {
    SQUAD_BUDGET,
    validateConfirmedSquad,
    validateSeasonSquad,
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

export interface FantasyGameweekWindow {
    gameweekKey: string;
    previousDeadline: string | null;
    deadline: string;
}

export interface FantasyManagerGameweekPick extends FantasyGameweekPick {
    players: Array<FantasyPlayerRecord & { playerId: string; fplPlayerId: number }>;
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

export interface ArchivedManagerScore {
    userId: string;
    managerRank: number;
    weeklyPoints: number;
    cumulativePoints: number;
}

export interface FantasyForumPost {
    id: string;
    authorId: string;
    authorName: string;
    managerRank: number | null;
    weeklyPoints: number | null;
    room: string;
    text: string;
    replyCount: number;
    createdAt: string;
    updatedAt?: string;
}

export interface FantasyForumReply {
    id: string;
    authorId: string;
    authorName: string;
    managerRank: number | null;
    weeklyPoints: number | null;
    text: string;
    mentions: string[];
    replyToId: string | null;
    createdAt: string;
}

export interface FantasyChallenge {
    id: string;
    challengerUid: string;
    challengerName: string;
    targetUid: string;
    targetName: string;
    sourcePostId: string | null;
    status: "pending" | "accepted" | "declined";
    gameweek?: number;
    gameweekName?: string;
    challengerLineup?: ConfirmedChallengePick[];
    targetLineup?: ConfirmedChallengePick[];
    finalScore?: object;
    createdAt: string;
    updatedAt: string;
    respondedAt?: string;
    finalizedAt?: string;
}

export type FantasyEngagementEventType =
    | "forum_post"
    | "forum_reply"
    | "challenge_created"
    | "challenge_responded";

export interface FantasyEngagementSummary {
    totalEvents: number;
    eventsThisMonth: number;
    byType: Record<FantasyEngagementEventType, number>;
}

export interface FantasyEngagementAllocationInput {
    userId: string;
    units: number;
}

export interface ConfirmedChallengePick {
    fplPlayerId: number;
    isCaptain: boolean;
}

export interface ChallengeAcceptance {
    gameweek: number;
    gameweekName: string;
    challengerLineup: ConfirmedChallengePick[];
    targetLineup: ConfirmedChallengePick[];
}

export interface FantasyUserProgress {
    xp: number;
    trustScore: number;
    arcade: {
        score: number;
        streak: number;
        round: number;
        answers: Record<string, { choiceId: string; correct: boolean; answeredAt: string }>;
    };
}

interface ForumPostRow extends QueryResultRow {
    id: string;
    author_id: string;
    author_name: string;
    manager_rank: number | null;
    weekly_points: number | null;
    room: string;
    text: string;
    reply_count: number;
    created_at: Date | string;
    updated_at: Date | string | null;
}

interface ForumReplyRow extends QueryResultRow {
    id: string;
    author_id: string;
    author_name: string;
    manager_rank: number | null;
    weekly_points: number | null;
    text: string;
    mentions: string[];
    reply_to_id: string | null;
    created_at: Date | string;
}

interface ChallengeRow extends QueryResultRow {
    id: string;
    challenger_uid: string;
    challenger_name: string;
    target_uid: string;
    target_name: string;
    source_post_id: string | null;
    status: "pending" | "accepted" | "declined";
    gameweek: number | null;
    gameweek_name: string | null;
    challenger_lineup: ConfirmedChallengePick[] | null;
    target_lineup: ConfirmedChallengePick[] | null;
    final_score: object | null;
    created_at: Date | string;
    updated_at: Date | string;
    responded_at: Date | string | null;
    finalized_at: Date | string | null;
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

const SEASON_KEY = process.env.FANTASY_SEASON_KEY?.trim() || "2026/27";
const PLAYER_BATCH_SIZE = 250;
const PLAYER_PARAMETER_COUNT = 14;
let pool: Pool | undefined;
let withdrawalPool: Pool | undefined;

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

export function getFantasySqlPool(): Pool {
    return getPool();
}

export function getWithdrawalSqlPool(): Pool {
    if (withdrawalPool) return withdrawalPool;
    const connectionString = process.env.WITHDRAWAL_DATABASE_URL?.trim();
    if (!connectionString) {
        throw new Error("WITHDRAWAL_DATABASE_URL is required for the withdrawal queue.");
    }

    withdrawalPool = new Pool({
        connectionString,
        ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined,
        max: 4,
        connectionTimeoutMillis: 5_000,
        idleTimeoutMillis: 30_000,
    });
    withdrawalPool.on("error", (error) => {
        console.error("Idle Goal Diggers withdrawal SQL connection error:", error);
    });
    return withdrawalPool;
}

const DEFAULT_USER_PROGRESS: FantasyUserProgress = {
    xp: 0,
    trustScore: 28,
    arcade: { score: 0, streak: 0, round: 1, answers: {} },
};

function mapUserProgress(row: {
    xp: number;
    trust_score: string | number;
    arcade_state: FantasyUserProgress["arcade"];
} | undefined): FantasyUserProgress {
    if (!row) return structuredClone(DEFAULT_USER_PROGRESS);
    return {
        xp: Number(row.xp),
        trustScore: Number(row.trust_score),
        arcade: row.arcade_state,
    };
}

export async function getFantasyUserProgress(userId: string): Promise<FantasyUserProgress> {
    const result = await getPool().query<{
        xp: number;
        trust_score: string | number;
        arcade_state: FantasyUserProgress["arcade"];
    }>(
        `SELECT xp, trust_score, arcade_state
         FROM fantasy_user_progress
         WHERE user_id = $1`,
        [userId],
    );
    return mapUserProgress(result.rows[0]);
}

export async function saveFantasyUserProgress(
    userId: string,
    progress: FantasyUserProgress,
): Promise<FantasyUserProgress> {
    const result = await getPool().query<{
        xp: number;
        trust_score: string | number;
        arcade_state: FantasyUserProgress["arcade"];
    }>(
        `INSERT INTO fantasy_user_progress (user_id, xp, trust_score, arcade_state)
         VALUES ($1, $2, $3, $4::jsonb)
         ON CONFLICT (user_id) DO UPDATE SET
             xp = GREATEST(fantasy_user_progress.xp, EXCLUDED.xp),
             trust_score = GREATEST(fantasy_user_progress.trust_score, EXCLUDED.trust_score),
             arcade_state = EXCLUDED.arcade_state,
             updated_at = now()
         RETURNING xp, trust_score, arcade_state`,
        [userId, progress.xp, progress.trustScore, JSON.stringify(progress.arcade)],
    );
    return mapUserProgress(result.rows[0]);
}

export async function importFantasyGuestProgress(
    userId: string,
    guestId: string,
    progress: FantasyUserProgress,
): Promise<{ imported: boolean; progress: FantasyUserProgress }> {
    return inTransaction(async (client) => {
        const imported = await client.query(
            `INSERT INTO fantasy_user_progress_imports (user_id, guest_id)
             VALUES ($1, $2)
             ON CONFLICT DO NOTHING
             RETURNING guest_id`,
            [userId, guestId],
        );
        if (imported.rowCount === 0) {
            const existing = await client.query<{
                xp: number;
                trust_score: string | number;
                arcade_state: FantasyUserProgress["arcade"];
            }>(
                `SELECT xp, trust_score, arcade_state
                 FROM fantasy_user_progress
                 WHERE user_id = $1`,
                [userId],
            );
            return { imported: false, progress: mapUserProgress(existing.rows[0]) };
        }

        const result = await client.query<{
            xp: number;
            trust_score: string | number;
            arcade_state: FantasyUserProgress["arcade"];
        }>(
            `INSERT INTO fantasy_user_progress (user_id, xp, trust_score, arcade_state)
             VALUES ($1, $2, $3, $4::jsonb)
             ON CONFLICT (user_id) DO UPDATE SET
                 xp = GREATEST(fantasy_user_progress.xp, EXCLUDED.xp),
                 trust_score = GREATEST(fantasy_user_progress.trust_score, EXCLUDED.trust_score),
                 arcade_state = CASE
                     WHEN COALESCE((EXCLUDED.arcade_state->>'score')::integer, 0)
                         >= COALESCE((fantasy_user_progress.arcade_state->>'score')::integer, 0)
                     THEN EXCLUDED.arcade_state
                     ELSE fantasy_user_progress.arcade_state
                 END,
                 updated_at = now()
             RETURNING xp, trust_score, arcade_state`,
            [userId, progress.xp, progress.trustScore, JSON.stringify(progress.arcade)],
        );
        return { imported: true, progress: mapUserProgress(result.rows[0]) };
    });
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

async function addFantasyEngagementEvent(
    client: PoolClient,
    userId: string,
    eventType: FantasyEngagementEventType,
    referenceId: string,
): Promise<void> {
    await client.query(
        `INSERT INTO fantasy_engagement_events (user_id, event_type, reference_id)
         VALUES ($1, $2, $3)
         ON CONFLICT (user_id, event_type, reference_id) DO NOTHING`,
        [userId, eventType, referenceId],
    );
}

async function lockUser(client: PoolClient, userId: string): Promise<void> {
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`gdf:${userId}`]);
}

async function getSeasonRosterLock(client: PoolClient, userId: string) {
    const result = await client.query<{
        player_ids: string[];
        confirmed_at: Date | string;
    }>(
        `SELECT player_ids, confirmed_at
         FROM fantasy_season_roster_locks
         WHERE user_id = $1 AND season_key = $2`,
        [userId, SEASON_KEY],
    );
    return result.rows[0] || null;
}

async function invalidatePick(
    client: PoolClient,
    userId: string,
    window: FantasyGameweekWindow,
    canEdit: boolean,
): Promise<void> {
    if (!canEdit) return;
    await client.query(
        `UPDATE fantasy_gameweek_picks
         SET status = 'unconfirmed', updated_at = now()
         WHERE user_id = $1
           AND status = 'confirmed'
           AND (
               gameweek_key = $2
               OR (
                   gameweek_key = 'current'
                   AND confirmed_at < $4::timestamptz
                   AND ($3::timestamptz IS NULL OR confirmed_at >= $3::timestamptz)
               )
           )`,
        [userId, window.gameweekKey, window.previousDeadline, window.deadline],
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

function mapForumPost(row: ForumPostRow): FantasyForumPost {
    return {
        id: row.id,
        authorId: row.author_id,
        authorName: row.author_name,
        managerRank: row.manager_rank,
        weeklyPoints: row.weekly_points,
        room: row.room,
        text: row.text,
        replyCount: row.reply_count,
        createdAt: new Date(row.created_at).toISOString(),
        ...(row.updated_at ? { updatedAt: new Date(row.updated_at).toISOString() } : {}),
    };
}

function mapForumReply(row: ForumReplyRow): FantasyForumReply {
    return {
        id: row.id,
        authorId: row.author_id,
        authorName: row.author_name,
        managerRank: row.manager_rank,
        weeklyPoints: row.weekly_points,
        text: row.text,
        mentions: row.mentions,
        replyToId: row.reply_to_id,
        createdAt: new Date(row.created_at).toISOString(),
    };
}

function mapChallenge(row: ChallengeRow): FantasyChallenge {
    return {
        id: row.id,
        challengerUid: row.challenger_uid,
        challengerName: row.challenger_name,
        targetUid: row.target_uid,
        targetName: row.target_name,
        sourcePostId: row.source_post_id,
        status: row.status,
        ...(row.gameweek !== null ? { gameweek: row.gameweek } : {}),
        ...(row.gameweek_name ? { gameweekName: row.gameweek_name } : {}),
        ...(row.challenger_lineup ? { challengerLineup: row.challenger_lineup } : {}),
        ...(row.target_lineup ? { targetLineup: row.target_lineup } : {}),
        ...(row.final_score ? { finalScore: row.final_score } : {}),
        createdAt: new Date(row.created_at).toISOString(),
        updatedAt: new Date(row.updated_at).toISOString(),
        ...(row.responded_at ? { respondedAt: new Date(row.responded_at).toISOString() } : {}),
        ...(row.finalized_at ? { finalizedAt: new Date(row.finalized_at).toISOString() } : {}),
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

export async function draftFantasyPlayer(
    userId: string,
    playerId: string,
    window: FantasyGameweekWindow,
    canEditPick: boolean,
): Promise<FantasyPlayerRecord> {
    return inTransaction(async (client) => {
        await lockUser(client, userId);
        if (await getSeasonRosterLock(client, userId)) throw new Error("season_roster_locked");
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
        await invalidatePick(client, userId, window, canEditPick);
        return mapPlayer({ ...player, drafted_by: userId, drafted_at: draftedAt });
    });
}

export async function undraftFantasyPlayer(
    userId: string,
    playerId: string,
    window: FantasyGameweekWindow,
    canEditPick: boolean,
): Promise<{ draftedAt: string }> {
    return inTransaction(async (client) => {
        await lockUser(client, userId);
        if (await getSeasonRosterLock(client, userId)) throw new Error("season_roster_locked");
        const result = await client.query<{ drafted_at: Date | string }>(
            "DELETE FROM fantasy_squad_players WHERE user_id = $1 AND player_id = $2 RETURNING drafted_at",
            [userId, playerId],
        );
        if (result.rowCount !== 1) throw new Error("player_not_drafted_by_user");
        await invalidatePick(client, userId, window, canEditPick);
        const draftedAt = result.rows[0].drafted_at;
        return {
            draftedAt: draftedAt instanceof Date ? draftedAt.toISOString() : new Date(draftedAt).toISOString(),
        };
    });
}

export async function clearFantasySquad(
    userId: string,
    window: FantasyGameweekWindow,
    canEditPick: boolean,
): Promise<number> {
    return inTransaction(async (client) => {
        await lockUser(client, userId);
        if (await getSeasonRosterLock(client, userId)) throw new Error("season_roster_locked");
        const result = await client.query(
            "DELETE FROM fantasy_squad_players WHERE user_id = $1",
            [userId],
        );
        const deletedCount = result.rowCount ?? 0;
        await invalidatePick(client, userId, window, canEditPick);
        return deletedCount;
    });
}

export async function replaceFantasySquad(
    userId: string,
    playerIds: string[],
    window: FantasyGameweekWindow,
    canEditPick: boolean,
): Promise<void> {
    return inTransaction(async (client) => {
        await lockUser(client, userId);
        if (await getSeasonRosterLock(client, userId)) throw new Error("season_roster_locked");
        if (playerIds.length !== 15 || new Set(playerIds).size !== 15) {
            throw new Error("invalid_squad_composition");
        }

        const result = await client.query<PlayerRow>(
            `SELECT p.*, s.user_id AS drafted_by, s.drafted_at
             FROM fantasy_players p
             LEFT JOIN fantasy_squad_players s ON s.player_id = p.id
             WHERE p.id = ANY($1::text[])
             ORDER BY p.id
             FOR UPDATE OF p`,
            [playerIds],
        );
        if (result.rows.length !== 15) throw new Error("player_not_found");
        if (result.rows.some((player) => player.drafted_by && player.drafted_by !== userId)) {
            throw new Error("player_unavailable");
        }

        const issue = validateSeasonSquad(result.rows.map(toSquadPlayer));
        if (issue) throw new Error(issue);

        await client.query("DELETE FROM fantasy_squad_players WHERE user_id = $1", [userId]);
        try {
            await client.query(
                `INSERT INTO fantasy_squad_players (user_id, player_id)
                 SELECT $1, selected.player_id
                 FROM unnest($2::text[]) AS selected(player_id)`,
                [userId, playerIds],
            );
        } catch (error) {
            if (sqlErrorCode(error) === "23505") throw new Error("player_unavailable");
            throw error;
        }
        await invalidatePick(client, userId, window, canEditPick);
    });
}

export async function lockFantasySeasonRoster(
    userId: string,
    window: FantasyGameweekWindow,
    canEditPick: boolean,
): Promise<{ seasonKey: string; playerIds: string[]; confirmedAt: string }> {
    return inTransaction(async (client) => {
        await lockUser(client, userId);
        const existing = await getSeasonRosterLock(client, userId);
        if (existing) {
            return {
                seasonKey: SEASON_KEY,
                playerIds: existing.player_ids,
                confirmedAt: existing.confirmed_at instanceof Date
                    ? existing.confirmed_at.toISOString()
                    : new Date(existing.confirmed_at).toISOString(),
            };
        }

        const result = await client.query<PlayerRow>(
            `SELECT p.*, s.user_id AS drafted_by, s.drafted_at
             FROM fantasy_squad_players s
             JOIN fantasy_players p ON p.id = s.player_id
             WHERE s.user_id = $1
             ORDER BY p.id
             FOR UPDATE OF p`,
            [userId],
        );
        const playerIds = result.rows.map((player) => player.id);
        const issue = validateSeasonSquad(result.rows.map(toSquadPlayer));
        if (issue) throw new Error(issue);

        const inserted = await client.query<{ confirmed_at: Date | string }>(
            `INSERT INTO fantasy_season_roster_locks (user_id, season_key, player_ids)
             VALUES ($1, $2, $3)
             RETURNING confirmed_at`,
            [userId, SEASON_KEY, playerIds],
        );
        await invalidatePick(client, userId, window, canEditPick);
        const confirmedAt = inserted.rows[0].confirmed_at instanceof Date
            ? inserted.rows[0].confirmed_at.toISOString()
            : new Date(inserted.rows[0].confirmed_at).toISOString();
        return { seasonKey: SEASON_KEY, playerIds, confirmedAt };
    });
}

export async function transferFantasyPlayer(
    userId: string,
    outgoingPlayerId: string,
    incomingPlayerId: string,
    window: FantasyGameweekWindow,
    canEditPick: boolean,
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
        await invalidatePick(client, userId, window, canEditPick);
    });
}

export async function getFantasySquad(
    userId: string,
    window: FantasyGameweekWindow,
): Promise<{
    squad: Array<FantasyPlayerRecord & { playerId: string }>;
    count: number;
    totalValue: string;
    budgetRemaining: string;
    rosterLock: { seasonKey: string; playerIds: string[]; confirmedAt: string } | null;
    gameweekPick: (FantasyGameweekPick & { players: Array<FantasyPlayerRecord & { playerId: string }> }) | null;
    gameweekWindow: FantasyGameweekWindow;
}> {
    const [squadResult, lockResult, pickResult] = await Promise.all([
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
            player_ids: string[];
            confirmed_at: Date | string;
        }>(
            `SELECT player_ids, confirmed_at
             FROM fantasy_season_roster_locks
             WHERE user_id = $1 AND season_key = $2`,
            [userId, SEASON_KEY],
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
             WHERE user_id = $1
               AND (
                   gameweek_key = $2
                   OR (
                       gameweek_key = 'current'
                       AND confirmed_at < $4::timestamptz
                       AND ($3::timestamptz IS NULL OR confirmed_at >= $3::timestamptz)
                   )
               )
             ORDER BY (gameweek_key = $2) DESC
             LIMIT 1`,
            [userId, window.gameweekKey, window.previousDeadline, window.deadline],
        ),
    ]);
    const squad = squadResult.rows.map((row) => ({ ...mapPlayer(row), playerId: row.id }));
    const totalValue = squad.reduce((total, player) => total + player.price, 0);
    const lockRow = lockResult.rows[0];
    const rosterLock = lockRow ? {
        seasonKey: SEASON_KEY,
        playerIds: lockRow.player_ids,
        confirmedAt: lockRow.confirmed_at instanceof Date
            ? lockRow.confirmed_at.toISOString()
            : new Date(lockRow.confirmed_at).toISOString(),
    } : null;
    const row = pickResult.rows[0];
    let gameweekPick: (FantasyGameweekPick & { players: Array<FantasyPlayerRecord & { playerId: string }> }) | null = null;
    if (row) {
        const pickPlayersResult = await getPool().query<PlayerRow>(
            `SELECT p.*, s.user_id AS drafted_by, s.drafted_at
             FROM fantasy_players p
             LEFT JOIN fantasy_squad_players s ON s.player_id = p.id
             WHERE p.id = ANY($1::text[])`,
            [row.player_ids],
        );
        const playersById = new Map(
            pickPlayersResult.rows.map((player) => [
                player.id,
                { ...mapPlayer(player), playerId: player.id },
            ]),
        );
        const players: Array<FantasyPlayerRecord & { playerId: string }> = [];
        for (const playerId of row.player_ids) {
            const player = playersById.get(playerId);
            if (!player) throw new Error("A saved gameweek pick references a player missing from the fantasy registry.");
            players.push(player);
        }
        gameweekPick = {
            gameweekKey: row.gameweek_key,
            playerIds: row.player_ids,
            startingPlayerIds: row.starting_player_ids,
            formation: row.formation,
            captainId: row.captain_id,
            status: row.status,
            confirmedAt: row.confirmed_at ? new Date(row.confirmed_at).toISOString() : null,
            players,
        };
    }

    return {
        squad,
        count: squad.length,
        totalValue: totalValue.toFixed(1),
        budgetRemaining: (SQUAD_BUDGET - totalValue).toFixed(1),
        rosterLock,
        gameweekPick,
        gameweekWindow: window,
    };
}

export async function getFantasyManagerGameweekPick(
    userId: string,
    window: FantasyGameweekWindow,
): Promise<FantasyManagerGameweekPick | null> {
    const pickResult = await getPool().query<{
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
         WHERE user_id = $1
           AND status = 'confirmed'
           AND (
               gameweek_key = $2
               OR (
                   gameweek_key = 'current'
                   AND confirmed_at < $4::timestamptz
                   AND ($3::timestamptz IS NULL OR confirmed_at >= $3::timestamptz)
               )
           )
         ORDER BY (gameweek_key = $2) DESC
         LIMIT 1`,
        [userId, window.gameweekKey, window.previousDeadline, window.deadline],
    );
    const row = pickResult.rows[0];
    if (!row) return null;

    const playerResult = await getPool().query<PlayerRow>(
        `SELECT p.*, s.user_id AS drafted_by, s.drafted_at
         FROM fantasy_players p
         LEFT JOIN fantasy_squad_players s ON s.player_id = p.id
         WHERE p.id = ANY($1::text[])`,
        [row.player_ids],
    );
    const playersById = new Map(
        playerResult.rows.map((player) => [player.id, {
            ...mapPlayer(player),
            playerId: player.id,
            fplPlayerId: player.fpl_player_id,
        }]),
    );
    const players: FantasyManagerGameweekPick["players"] = [];
    for (const playerId of row.player_ids) {
        const player = playersById.get(playerId);
        if (!player) throw new Error("A saved gameweek pick references a player missing from the fantasy registry.");
        players.push(player);
    }

    return {
        gameweekKey: row.gameweek_key,
        playerIds: row.player_ids,
        startingPlayerIds: row.starting_player_ids,
        formation: row.formation,
        captainId: row.captain_id,
        status: row.status,
        confirmedAt: row.confirmed_at ? new Date(row.confirmed_at).toISOString() : null,
        players,
    };
}

export async function listConfirmedStartingPlayers(
    window: FantasyGameweekWindow,
): Promise<ConfirmedStartingPlayer[]> {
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
         WHERE pick.status = 'confirmed'
           AND (
               pick.gameweek_key = $1
               OR (
                   pick.gameweek_key = 'current'
                   AND pick.confirmed_at < $3::timestamptz
                   AND ($2::timestamptz IS NULL OR pick.confirmed_at >= $2::timestamptz)
               )
           )
         ORDER BY pick.user_id, starter.player_id`,
        [window.gameweekKey, window.previousDeadline, window.deadline],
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

export async function getArchivedManagerGameweekScores(gameweek: number): Promise<ArchivedManagerScore[]> {
    const result = await getPool().query<{
        user_id: string;
        manager_rank: number;
        weekly_points: number;
        cumulative_points: number;
    }>(
        `WITH numeric_picks AS (
            SELECT user_id,
                   CASE WHEN gameweek_key ~ '^[1-9][0-9]{0,2}$'
                        THEN gameweek_key::integer END AS gameweek,
                   starting_player_ids, captain_id
            FROM fantasy_gameweek_picks
            WHERE status = 'confirmed'
              AND gameweek_key ~ '^[1-9][0-9]{0,2}$'
         ),
         manager_week_scores AS (
            SELECT pick.user_id, pick.gameweek,
                   SUM(score.total_points + CASE WHEN pick.captain_id = starter.player_id THEN score.total_points ELSE 0 END)::integer
                       AS weekly_points
            FROM numeric_picks pick
            CROSS JOIN LATERAL unnest(pick.starting_player_ids) AS starter(player_id)
            JOIN fantasy_players player ON player.id = starter.player_id
            JOIN fpl_gameweek_player_scores score
              ON score.fpl_player_id = player.fpl_player_id
             AND score.gameweek = pick.gameweek
            GROUP BY pick.user_id, pick.gameweek, pick.starting_player_ids, pick.captain_id
            HAVING cardinality(pick.starting_player_ids) = 11
               AND COUNT(DISTINCT starter.player_id) = 11
               AND COUNT(score.fpl_player_id) = 11
               AND BOOL_OR(pick.captain_id = starter.player_id)
         ),
         cumulative_scores AS (
            SELECT user_id, SUM(weekly_points)::integer AS cumulative_points
            FROM manager_week_scores
            WHERE gameweek <= $1
            GROUP BY user_id
         ),
         selected_week AS (
            SELECT user_id, weekly_points
            FROM manager_week_scores
            WHERE gameweek = $1
         )
         SELECT selected.user_id,
                DENSE_RANK() OVER (ORDER BY selected.weekly_points DESC)::integer AS manager_rank,
                selected.weekly_points,
                cumulative.cumulative_points
         FROM selected_week selected
         JOIN cumulative_scores cumulative USING (user_id)
         ORDER BY selected.weekly_points DESC, selected.user_id`,
        [gameweek],
    );

    return result.rows.map((row) => ({
        userId: row.user_id,
        managerRank: row.manager_rank,
        weeklyPoints: row.weekly_points,
        cumulativePoints: row.cumulative_points,
    }));
}

export async function listFantasyForumPosts(limit: number): Promise<FantasyForumPost[]> {
    const result = await getPool().query<ForumPostRow>(
        `SELECT id, author_id, author_name, manager_rank, weekly_points, room, text,
                reply_count, created_at, updated_at
         FROM fantasy_forum_posts
         WHERE room = 'banter-ground'
         ORDER BY created_at DESC
         LIMIT $1`,
        [limit],
    );
    return result.rows.reverse().map(mapForumPost);
}

export async function createFantasyForumPost(input: {
    authorId: string;
    authorName: string;
    room: string;
    text: string;
}): Promise<FantasyForumPost> {
    return inTransaction(async (client) => {
        const id = randomUUID();
        const result = await client.query<ForumPostRow>(
            `INSERT INTO fantasy_forum_posts (id, author_id, author_name, room, text)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id, author_id, author_name, manager_rank, weekly_points, room, text,
                       reply_count, created_at, updated_at`,
            [id, input.authorId, input.authorName, input.room, input.text],
        );
        await addFantasyEngagementEvent(client, input.authorId, "forum_post", id);
        return mapForumPost(result.rows[0]);
    });
}

export async function getFantasyEngagementSummary(userId: string): Promise<FantasyEngagementSummary> {
    const result = await getPool().query<{
        event_type: FantasyEngagementEventType;
        total_events: number;
        events_this_month: number;
    }>(
        `SELECT event_type,
                COUNT(*)::integer AS total_events,
                COUNT(*) FILTER (
                    WHERE created_at >= date_trunc('month', now())
                )::integer AS events_this_month
         FROM fantasy_engagement_events
         WHERE user_id = $1
         GROUP BY event_type`,
        [userId],
    );
    const byType: FantasyEngagementSummary["byType"] = {
        forum_post: 0,
        forum_reply: 0,
        challenge_created: 0,
        challenge_responded: 0,
    };
    let totalEvents = 0;
    let eventsThisMonth = 0;
    for (const row of result.rows) {
        byType[row.event_type] = row.total_events;
        totalEvents += row.total_events;
        eventsThisMonth += row.events_this_month;
    }
    return { totalEvents, eventsThisMonth, byType };
}

export async function getFantasyMonthlyEngagementUnits(
    periodStart: Date,
    periodEnd: Date,
): Promise<FantasyEngagementAllocationInput[]> {
    const result = await getPool().query<{ user_id: string; units: string }>(
        `SELECT user_id, COUNT(*)::text AS units
         FROM fantasy_engagement_events
         WHERE event_type IN ('forum_post', 'forum_reply')
           AND created_at >= $1
           AND created_at < $2
         GROUP BY user_id
         ORDER BY user_id`,
        [periodStart, periodEnd],
    );
    return result.rows.map(({ user_id, units }) => {
        const parsedUnits = Number(units);
        if (!Number.isSafeInteger(parsedUnits) || parsedUnits < 0) {
            throw new Error("invalid_monthly_engagement_units");
        }
        return { userId: user_id, units: parsedUnits };
    });
}

export async function forumPostExists(postId: string): Promise<boolean> {
    const result = await getPool().query<{ exists: boolean }>(
        "SELECT EXISTS (SELECT 1 FROM fantasy_forum_posts WHERE id = $1) AS exists",
        [postId],
    );
    return result.rows[0].exists;
}

export async function upsertFantasyUserProfile(userId: string, displayName: string): Promise<void> {
    const normalizedName = displayName.trim().slice(0, 64);
    if (!normalizedName) return;
    await getPool().query(
        `INSERT INTO fantasy_user_profiles (user_id, display_name)
         VALUES ($1, $2)
         ON CONFLICT (user_id) DO UPDATE
         SET display_name = EXCLUDED.display_name, updated_at = now()`,
        [userId, normalizedName],
    );
}

export async function getFantasyUserDisplayNames(userIds: string[]): Promise<Map<string, string>> {
    if (userIds.length === 0) return new Map();
    const result = await getPool().query<{ user_id: string; display_name: string }>(
        `SELECT user_id, display_name
         FROM fantasy_user_profiles
         WHERE user_id = ANY($1::text[])`,
        [userIds],
    );
    return new Map(result.rows.map((row) => [row.user_id, row.display_name]));
}

export async function isFantasyManager(userId: string): Promise<boolean> {
    const result = await getPool().query<{ exists: boolean }>(
        `SELECT EXISTS (
            SELECT 1 FROM fantasy_user_profiles WHERE user_id = $1
            UNION ALL
            SELECT 1 FROM fantasy_squad_players WHERE user_id = $1
            UNION ALL
            SELECT 1 FROM fantasy_gameweek_picks WHERE user_id = $1
         ) AS exists`,
        [userId],
    );
    return result.rows[0].exists;
}

export async function listFantasyForumReplies(postId: string): Promise<FantasyForumReply[] | null> {
    const post = await getPool().query<{ exists: boolean }>(
        "SELECT EXISTS (SELECT 1 FROM fantasy_forum_posts WHERE id = $1) AS exists",
        [postId],
    );
    if (!post.rows[0].exists) return null;

    const result = await getPool().query<ForumReplyRow>(
        `SELECT id, author_id, author_name, manager_rank, weekly_points, text,
                mentions, reply_to_id, created_at
         FROM fantasy_forum_replies
         WHERE post_id = $1
         ORDER BY created_at ASC
         LIMIT 100`,
        [postId],
    );
    return result.rows.map(mapForumReply);
}

export async function createFantasyForumReply(input: {
    postId: string;
    authorId: string;
    authorName: string;
    text: string;
    mentions: string[];
    replyToId: string | null;
}): Promise<FantasyForumReply> {
    return inTransaction(async (client) => {
        const post = await client.query(
            "SELECT id FROM fantasy_forum_posts WHERE id = $1 FOR UPDATE",
            [input.postId],
        );
        if (post.rowCount === 0) throw new Error("forum_post_not_found");

        const result = await client.query<ForumReplyRow>(
            `INSERT INTO fantasy_forum_replies (
                id, post_id, author_id, author_name, text, mentions, reply_to_id
             ) VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING id, author_id, author_name, manager_rank, weekly_points, text,
                       mentions, reply_to_id, created_at`,
            [
                randomUUID(),
                input.postId,
                input.authorId,
                input.authorName,
                input.text,
                input.mentions,
                input.replyToId,
            ],
        );
        await client.query(
            `UPDATE fantasy_forum_posts
             SET reply_count = reply_count + 1, updated_at = now()
             WHERE id = $1`,
            [input.postId],
        );
        await addFantasyEngagementEvent(client, input.authorId, "forum_reply", result.rows[0].id);
        return mapForumReply(result.rows[0]);
    });
}

export async function createFantasyChallenge(input: {
    challengerUid: string;
    challengerName: string;
    targetUid: string;
    targetName: string;
    sourcePostId: string | null;
}): Promise<FantasyChallenge> {
    return inTransaction(async (client) => {
        const id = randomUUID();
        const result = await client.query<ChallengeRow>(
            `INSERT INTO fantasy_challenges (
                id, challenger_uid, challenger_name, target_uid, target_name, source_post_id, status
             ) VALUES ($1, $2, $3, $4, $5, $6, 'pending')
             RETURNING *`,
            [
                id,
                input.challengerUid,
                input.challengerName,
                input.targetUid,
                input.targetName,
                input.sourcePostId,
            ],
        );
        await addFantasyEngagementEvent(client, input.challengerUid, "challenge_created", id);
        return mapChallenge(result.rows[0]);
    });
}

export async function listFantasyChallenges(userId: string): Promise<{
    incoming: FantasyChallenge[];
    outgoing: FantasyChallenge[];
}> {
    const [incoming, outgoing] = await Promise.all([
        getPool().query<ChallengeRow>(
            `SELECT * FROM fantasy_challenges
             WHERE target_uid = $1
             ORDER BY created_at DESC
             LIMIT 50`,
            [userId],
        ),
        getPool().query<ChallengeRow>(
            `SELECT * FROM fantasy_challenges
             WHERE challenger_uid = $1
             ORDER BY created_at DESC
             LIMIT 50`,
            [userId],
        ),
    ]);
    return {
        incoming: incoming.rows.map(mapChallenge),
        outgoing: outgoing.rows.map(mapChallenge),
    };
}

export async function getFantasyChallenge(challengeId: string): Promise<FantasyChallenge | null> {
    const result = await getPool().query<ChallengeRow>(
        "SELECT * FROM fantasy_challenges WHERE id = $1",
        [challengeId],
    );
    return result.rows[0] ? mapChallenge(result.rows[0]) : null;
}

export async function respondToFantasyChallenge(
    challengeId: string,
    targetUid: string,
    decision: "accepted" | "declined",
    acceptance?: ChallengeAcceptance,
): Promise<"updated" | "not_found" | "not_allowed" | "already_resolved"> {
    return inTransaction(async (client) => {
        const result = await client.query<ChallengeRow>(
            "SELECT * FROM fantasy_challenges WHERE id = $1 FOR UPDATE",
            [challengeId],
        );
        const row = result.rows[0];
        if (!row) return "not_found";
        if (row.target_uid !== targetUid) return "not_allowed";
        if (row.status !== "pending") return "already_resolved";

        await client.query(
            `UPDATE fantasy_challenges
             SET status = $2,
                 gameweek = $3,
                 gameweek_name = $4,
                 challenger_lineup = $5::jsonb,
                 target_lineup = $6::jsonb,
                 responded_at = now(),
                 updated_at = now()
             WHERE id = $1`,
            [
                challengeId,
                decision,
                acceptance?.gameweek ?? null,
                acceptance?.gameweekName ?? null,
                acceptance ? JSON.stringify(acceptance.challengerLineup) : null,
                acceptance ? JSON.stringify(acceptance.targetLineup) : null,
            ],
        );
        await addFantasyEngagementEvent(client, targetUid, "challenge_responded", challengeId);
        return "updated";
    });
}

export async function saveFantasyChallengeScore(
    challengeId: string,
    score: object,
): Promise<object | null> {
    const result = await getPool().query<{ final_score: object | null }>(
        `UPDATE fantasy_challenges
         SET final_score = COALESCE(final_score, $2::jsonb),
             finalized_at = COALESCE(finalized_at, now()),
             updated_at = now()
         WHERE id = $1 AND status = 'accepted'
         RETURNING final_score`,
        [challengeId, JSON.stringify(score)],
    );
    return result.rows[0]?.final_score ?? null;
}

export async function confirmFantasySquad(
    userId: string,
    playerIds: string[],
    startingPlayerIds: string[],
    formation: string,
    captainId: string,
    window: FantasyGameweekWindow,
): Promise<string> {
    return inTransaction(async (client) => {
        await lockUser(client, userId);
        if (!await getSeasonRosterLock(client, userId)) throw new Error("season_roster_not_locked");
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
            [userId, window.gameweekKey, playerIds, startingPlayerIds, formation, captainId, confirmedAt],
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
