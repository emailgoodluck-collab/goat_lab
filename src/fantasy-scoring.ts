import {
    listConfirmedStartingPlayers,
    type ConfirmedStartingPlayer,
    type FantasyGameweekWindow,
} from "./fantasy-sql.js";

export interface FplEvent {
    id: number;
    name: string;
    is_current: boolean;
    is_next?: boolean;
    finished: boolean;
    data_checked?: boolean;
    deadline_time?: string;
}

export interface FantasyGameweekContext {
    event: FplEvent;
    window: FantasyGameweekWindow;
}

export function selectRecentCompletedGameweeks(events: FplEvent[], count = 5): FplEvent[] {
    if (!Number.isInteger(count) || count < 1) {
        throw new Error("Completed gameweek count must be a positive integer.");
    }
    const completed = events
        .filter((event) => event.finished)
        .sort((left, right) => right.id - left.id)
        .slice(0, count);
    if (completed.length !== count) {
        throw new Error(`Expected ${count} completed gameweeks; only ${completed.length} are available.`);
    }
    return completed;
}

interface FplBootstrapResponse {
    events: FplEvent[];
}

interface FplLiveResponse {
    elements: Array<{
        id: number;
        stats: { total_points: number };
    }>;
}

export interface ManagerGameweekScore {
    userId: string;
    managerRank: number;
    weeklyPoints: number;
}

export interface FantasyLeaderboard {
    gameweek: number;
    gameweekName: string;
    isFinal: boolean;
    rankings: ManagerGameweekScore[];
}

export interface MonthlyManagerScore {
    userId: string;
    managerRank: number;
    totalPoints: number;
    gameweeksPlayed: number;
}

export interface ChallengeScoreResult {
    gameweek: number;
    gameweekName: string;
    challengerPoints: number | null;
    targetPoints: number | null;
    result: "pending" | "live" | "won" | "lost" | "draw";
}

export interface ChallengeLineupPick {
    fplPlayerId: number;
    isCaptain: boolean;
}

export interface OfficialGameweekScores {
    gameweek: number;
    gameweekName: string;
    isFinal: boolean;
    pointsByPlayer: Map<number, number>;
}

let cachedLeaderboard: { expiresAt: number; value: FantasyLeaderboard } | null = null;
let leaderboardRequest: Promise<FantasyLeaderboard> | null = null;
let leaderboardGeneration = 0;
let cachedGameweek: { expiresAt: number; value: FplEvent } | null = null;
let gameweekRequest: Promise<FplEvent> | null = null;
const officialScoresCache = new Map<number, { expiresAt: number; value: OfficialGameweekScores }>();
const officialScoresRequests = new Map<number, Promise<OfficialGameweekScores>>();
const CACHE_DURATION_MS = 60_000;

async function fetchJson<T>(url: string): Promise<T> {
    const response = await fetch(url, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`FPL scoring feed returned HTTP ${response.status}.`);
    return await response.json() as T;
}

export function calculateManagerGameweekScores(
    picks: ConfirmedStartingPlayer[],
    playerPoints: Map<number, number>,
): Array<{ userId: string; weeklyPoints: number }> {
    const scores = new Map<string, number>();
    for (const pick of picks) {
        const points = playerPoints.get(pick.fplPlayerId);
        if (points === undefined || !Number.isSafeInteger(points)) {
            throw new Error(`Missing official gameweek points for FPL player ${pick.fplPlayerId}.`);
        }
        const playerScore = points * (pick.isCaptain ? 2 : 1);
        const managerScore = (scores.get(pick.userId) || 0) + playerScore;
        if (!Number.isSafeInteger(managerScore)) throw new Error("Manager gameweek score overflow.");
        scores.set(pick.userId, managerScore);
    }

    return Array.from(scores, ([userId, weeklyPoints]) => ({ userId, weeklyPoints }))
        .sort((left, right) => right.weeklyPoints - left.weeklyPoints || left.userId.localeCompare(right.userId));
}

export function rankManagerGameweekScores(
    scores: Array<{ userId: string; weeklyPoints: number }>,
): ManagerGameweekScore[] {
    let previousPoints: number | null = null;
    let previousRank = 0;
    return scores.map((score, index) => {
        if (score.weeklyPoints !== previousPoints) previousRank = index + 1;
        previousPoints = score.weeklyPoints;
        return { ...score, managerRank: previousRank };
    });
}

export function rankMonthlyManagerScores(
    gameweeks: Array<Array<{ userId: string; weeklyPoints: number }>>,
): MonthlyManagerScore[] {
    const totals = new Map<string, { totalPoints: number; gameweeksPlayed: number }>();
    for (const gameweek of gameweeks) {
        for (const score of gameweek) {
            const current = totals.get(score.userId) || { totalPoints: 0, gameweeksPlayed: 0 };
            const totalPoints = current.totalPoints + score.weeklyPoints;
            if (!Number.isSafeInteger(totalPoints)) throw new Error("Monthly manager score overflow.");
            totals.set(score.userId, {
                totalPoints,
                gameweeksPlayed: current.gameweeksPlayed + 1,
            });
        }
    }

    const sorted = Array.from(totals, ([userId, score]) => ({ userId, ...score }))
        .sort((left, right) => right.totalPoints - left.totalPoints || left.userId.localeCompare(right.userId));
    let previousPoints: number | null = null;
    let previousRank = 0;
    return sorted.map((score, index) => {
        if (score.totalPoints !== previousPoints) previousRank = index + 1;
        previousPoints = score.totalPoints;
        return { ...score, managerRank: previousRank };
    });
}

export function selectFantasyMonthGameweeks(events: FplEvent[], referenceDate = new Date()): FplEvent[] {
    const year = referenceDate.getUTCFullYear();
    const month = referenceDate.getUTCMonth();
    return events
        .filter((event) => {
            if (!event.deadline_time) return false;
            const deadline = new Date(event.deadline_time);
            return Number.isFinite(deadline.getTime())
                && deadline.getUTCFullYear() === year
                && deadline.getUTCMonth() === month;
        })
        .sort((left, right) => left.id - right.id);
}

export function resolveChallengeScore(
    gameweek: number,
    gameweekName: string,
    isFinal: boolean,
    challengerPoints: number | null,
    targetPoints: number | null,
): ChallengeScoreResult {
    if (challengerPoints === null || targetPoints === null) {
        return { gameweek, gameweekName, challengerPoints, targetPoints, result: "pending" };
    }
    if (!isFinal) {
        return { gameweek, gameweekName, challengerPoints, targetPoints, result: "live" };
    }
    return {
        gameweek,
        gameweekName,
        challengerPoints,
        targetPoints,
        result: challengerPoints > targetPoints ? "won" : challengerPoints < targetPoints ? "lost" : "draw",
    };
}

export function calculateChallengeLineupPoints(
    lineup: ChallengeLineupPick[],
    playerPoints: Map<number, number>,
): number {
    let total = 0;
    for (const pick of lineup) {
        const points = playerPoints.get(pick.fplPlayerId);
        if (points === undefined || !Number.isSafeInteger(points)) {
            throw new Error(`Missing official gameweek points for FPL player ${pick.fplPlayerId}.`);
        }
        total += points * (pick.isCaptain ? 2 : 1);
        if (!Number.isSafeInteger(total)) throw new Error("Challenge gameweek score overflow.");
    }
    return total;
}

async function loadOfficialGameweekScores(gameweek: number): Promise<OfficialGameweekScores> {
    const bootstrap = await fetchJson<FplBootstrapResponse>(
        "https://fantasy.premierleague.com/api/bootstrap-static/",
    );
    if (!Array.isArray(bootstrap.events)) throw new Error("FPL bootstrap response is missing events.");
    const event = bootstrap.events.find((candidate) => candidate.id === gameweek);
    if (!event) throw new Error(`FPL gameweek ${gameweek} is unavailable.`);
    const live = await fetchJson<FplLiveResponse>(
        `https://fantasy.premierleague.com/api/event/${event.id}/live/`,
    );
    if (!Array.isArray(live.elements)) throw new Error("FPL live response is missing player scores.");
    const pointsByPlayer = new Map<number, number>();
    for (const entry of live.elements) {
        const points = Number(entry.stats?.total_points);
        if (!Number.isInteger(entry.id) || !Number.isSafeInteger(points)) {
            throw new Error("FPL live response contains invalid player scores.");
        }
        pointsByPlayer.set(entry.id, points);
    }
    return {
        gameweek: event.id,
        gameweekName: event.name,
        isFinal: event.finished && event.data_checked === true,
        pointsByPlayer,
    };
}

export async function getOfficialGameweekScores(gameweek: number): Promise<OfficialGameweekScores> {
    const cached = officialScoresCache.get(gameweek);
    if (cached && cached.expiresAt > Date.now()) return cached.value;
    let request = officialScoresRequests.get(gameweek);
    if (!request) {
        request = loadOfficialGameweekScores(gameweek).then((value) => {
            officialScoresCache.set(gameweek, { value, expiresAt: Date.now() + CACHE_DURATION_MS });
            return value;
        }).finally(() => {
            officialScoresRequests.delete(gameweek);
        });
        officialScoresRequests.set(gameweek, request);
    }
    return request;
}

export function selectChallengeGameweek(events: FplEvent[]): FplEvent {
    const event = events.find((candidate) => candidate.is_current && !candidate.finished)
        || events.find((candidate) => candidate.is_next)
        || events.find((candidate) => candidate.is_current)
        || events.filter((candidate) => candidate.finished).sort((left, right) => right.id - left.id)[0];
    if (!event) throw new Error("No current, upcoming, or completed FPL gameweek is available.");
    return event;
}

export function selectFantasyPickGameweek(events: FplEvent[], now = new Date()): FplEvent {
    const selectable = events
        .filter((event) => !event.finished
            && event.deadline_time
            && Number.isFinite(Date.parse(event.deadline_time))
            && Date.parse(event.deadline_time) > now.getTime())
        .sort((left, right) => left.id - right.id);
    return selectable.find((event) => event.is_current)
        || selectable.find((event) => event.is_next)
        || selectable[0]
        || selectChallengeGameweek(events);
}

export function createFantasyGameweekContext(events: FplEvent[], gameweek: number): FantasyGameweekContext {
    const event = events.find((candidate) => candidate.id === gameweek);
    if (!event) throw new Error(`FPL gameweek ${gameweek} is unavailable.`);
    if (!event.deadline_time || !Number.isFinite(Date.parse(event.deadline_time))) {
        throw new Error(`FPL gameweek ${gameweek} is missing a valid deadline.`);
    }

    const previousEvent = events
        .filter((candidate) => candidate.id < gameweek)
        .sort((left, right) => right.id - left.id)[0];
    const previousDeadline = previousEvent?.deadline_time
        && Number.isFinite(Date.parse(previousEvent.deadline_time))
        ? previousEvent.deadline_time
        : event.deadline_time;

    return {
        event,
        window: {
            gameweekKey: String(event.id),
            previousDeadline,
            deadline: event.deadline_time,
        },
    };
}

async function loadFantasyGameweekContext(gameweek: number): Promise<FantasyGameweekContext> {
    const bootstrap = await fetchJson<FplBootstrapResponse>(
        "https://fantasy.premierleague.com/api/bootstrap-static/",
    );
    if (!Array.isArray(bootstrap.events)) throw new Error("FPL bootstrap response is missing events.");
    return createFantasyGameweekContext(bootstrap.events, gameweek);
}

export async function getFantasyGameweekContext(gameweek: number): Promise<FantasyGameweekContext> {
    return loadFantasyGameweekContext(gameweek);
}

export async function getChallengeGameweekContext(): Promise<FantasyGameweekContext> {
    const bootstrap = await fetchJson<FplBootstrapResponse>(
        "https://fantasy.premierleague.com/api/bootstrap-static/",
    );
    if (!Array.isArray(bootstrap.events)) throw new Error("FPL bootstrap response is missing events.");
    const event = selectChallengeGameweek(bootstrap.events);
    return createFantasyGameweekContext(bootstrap.events, event.id);
}

export async function getFantasyPickGameweekContext(now = new Date()): Promise<FantasyGameweekContext> {
    const bootstrap = await fetchJson<FplBootstrapResponse>(
        "https://fantasy.premierleague.com/api/bootstrap-static/",
    );
    if (!Array.isArray(bootstrap.events)) throw new Error("FPL bootstrap response is missing events.");
    const event = selectFantasyPickGameweek(bootstrap.events, now);
    return createFantasyGameweekContext(bootstrap.events, event.id);
}

async function loadCurrentGameweek(): Promise<FplEvent> {
    const bootstrap = await fetchJson<FplBootstrapResponse>(
        "https://fantasy.premierleague.com/api/bootstrap-static/",
    );
    if (!Array.isArray(bootstrap.events)) throw new Error("FPL bootstrap response is missing events.");

    const event = bootstrap.events.find((candidate) => candidate.is_current)
        || bootstrap.events.filter((candidate) => candidate.finished).sort((a, b) => b.id - a.id)[0];
    if (!event) throw new Error("No current or completed FPL gameweek is available.");
    return event;
}

export async function getChallengeGameweek(): Promise<FplEvent> {
    const bootstrap = await fetchJson<FplBootstrapResponse>(
        "https://fantasy.premierleague.com/api/bootstrap-static/",
    );
    if (!Array.isArray(bootstrap.events)) throw new Error("FPL bootstrap response is missing events.");
    return selectChallengeGameweek(bootstrap.events);
}

export async function getFantasyCurrentMonthGameweeks(referenceDate = new Date()): Promise<FplEvent[]> {
    const bootstrap = await fetchJson<FplBootstrapResponse>(
        "https://fantasy.premierleague.com/api/bootstrap-static/",
    );
    if (!Array.isArray(bootstrap.events)) throw new Error("FPL bootstrap response is missing events.");
    return selectFantasyMonthGameweeks(bootstrap.events, referenceDate);
}

export async function getCurrentFantasyGameweek(): Promise<FplEvent> {
    if (cachedGameweek && cachedGameweek.expiresAt > Date.now()) return cachedGameweek.value;
    if (!gameweekRequest) {
        gameweekRequest = loadCurrentGameweek().then((value) => {
            cachedGameweek = { value, expiresAt: Date.now() + CACHE_DURATION_MS };
            return value;
        }).finally(() => {
            gameweekRequest = null;
        });
    }
    return gameweekRequest;
}

async function loadLeaderboard(): Promise<FantasyLeaderboard> {
    const event = await getCurrentFantasyGameweek();

    const live = await fetchJson<FplLiveResponse>(
        `https://fantasy.premierleague.com/api/event/${event.id}/live/`,
    );
    if (!Array.isArray(live.elements)) throw new Error("FPL live response is missing player scores.");

    const pointsByPlayer = new Map<number, number>();
    for (const entry of live.elements) {
        const points = Number(entry.stats?.total_points);
        if (!Number.isInteger(entry.id) || !Number.isSafeInteger(points)) {
            throw new Error("FPL live response contains invalid player scores.");
        }
        pointsByPlayer.set(entry.id, points);
    }

    const { window } = await getFantasyGameweekContext(event.id);
    const picks = await listConfirmedStartingPlayers(window);
    const scores = calculateManagerGameweekScores(picks, pointsByPlayer);
    return {
        gameweek: event.id,
        gameweekName: event.name,
        isFinal: event.finished,
        rankings: rankManagerGameweekScores(scores),
    };
}

export async function getFantasyLeaderboard(): Promise<FantasyLeaderboard> {
    if (cachedLeaderboard && cachedLeaderboard.expiresAt > Date.now()) return cachedLeaderboard.value;
    if (leaderboardRequest) return leaderboardRequest;
    const generation = leaderboardGeneration;
    const request = loadLeaderboard().then((value) => {
            if (generation === leaderboardGeneration) {
                cachedLeaderboard = { value, expiresAt: Date.now() + CACHE_DURATION_MS };
            }
            return value;
        }).finally(() => {
            if (leaderboardRequest === request) leaderboardRequest = null;
        });
    leaderboardRequest = request;
    return request;
}

export function invalidateFantasyLeaderboardCache(): void {
    leaderboardGeneration += 1;
    cachedLeaderboard = null;
    leaderboardRequest = null;
}
