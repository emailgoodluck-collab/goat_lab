import { syncFantasyPlayers, type FantasyPlayerInput } from "./fantasy-sql.js";

interface FplPlayer {
    id: number;
    first_name: string;
    second_name: string;
    web_name?: string;
    element_type: number;
    team: number;
    now_cost: number;
    selected_by_percent: string;
    chance_of_playing_next_round: number | null;
    form: string;
    points_per_game: string;
    total_points: number;
    news?: string;
    news_added?: string | null;
}

interface FplBootstrapResponse {
    elements: FplPlayer[];
    teams: Array<{ id: number; name: string; short_name: string }>;
    events?: unknown;
}

export interface NextGameweekDeadline {
    gameweek: number;
    name: string;
    deadlineTime: string;
}

export interface FinishedGameweek {
    gameweek: number;
    deadlineTime: string;
}

export interface FantasyPlayerNews {
    title: string;
    url: string;
    source: string;
    publishedAt: string;
}

const POSITION_BY_ELEMENT: Record<number, string> = {
    1: "GK",
    2: "DEF",
    3: "MID",
    4: "FW",
};

export const PLAYER_REGISTRY_REFRESH_INTERVAL_MS = 15 * 60 * 1000;

export function isPlayerRegistryStale(
    lastSyncedAt: Date | string | number | null | undefined,
    now = Date.now(),
): boolean {
    if (lastSyncedAt === null || lastSyncedAt === undefined) return true;
    const syncedAt = lastSyncedAt instanceof Date
        ? lastSyncedAt.getTime()
        : typeof lastSyncedAt === "number"
            ? lastSyncedAt
            : Date.parse(lastSyncedAt);
    const age = now - syncedAt;
    return !Number.isFinite(syncedAt)
        || !Number.isFinite(now)
        || age < -5 * 60 * 1000
        || age >= PLAYER_REGISTRY_REFRESH_INTERVAL_MS;
}


function parseFplNumber(value: string): number {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
}

export function parseNextGameweekDeadline(value: unknown): NextGameweekDeadline {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw new Error("FPL bootstrap response is missing events.");
    }

    const events = (value as { events?: unknown }).events;
    if (!Array.isArray(events)) throw new Error("FPL bootstrap response is missing events.");

    const nextEvent = events.find((event) =>
        typeof event === "object"
        && event !== null
        && !Array.isArray(event)
        && (event as Record<string, unknown>).is_next === true,
    ) as Record<string, unknown> | undefined;
    if (!nextEvent) throw new Error("FPL bootstrap response has no upcoming gameweek.");

    const gameweek = nextEvent.id;
    const name = nextEvent.name;
    const deadlineTime = nextEvent.deadline_time;
    if (!Number.isSafeInteger(gameweek) || (gameweek as number) <= 0) {
        throw new Error("FPL upcoming gameweek has an invalid identifier.");
    }
    if (typeof deadlineTime !== "string" || !Number.isFinite(Date.parse(deadlineTime))) {
        throw new Error("FPL upcoming gameweek has an invalid deadline.");
    }

    return {
        gameweek: gameweek as number,
        name: typeof name === "string" && name.trim() ? name.trim() : `Gameweek ${gameweek}`,
        deadlineTime: new Date(deadlineTime).toISOString(),
    };
}

export async function getNextGameweekDeadline(): Promise<NextGameweekDeadline> {
    const response = await fetch("https://fantasy.premierleague.com/api/bootstrap-static/", {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`FPL API returned HTTP ${response.status}.`);
    return parseNextGameweekDeadline(await response.json());
}

export function parseFinishedGameweeks(value: unknown): FinishedGameweek[] {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw new Error("FPL bootstrap response is missing events.");
    }

    const events = (value as { events?: unknown }).events;
    if (!Array.isArray(events)) throw new Error("FPL bootstrap response is missing events.");

    return events.flatMap((entry): FinishedGameweek[] => {
        if (typeof entry !== "object" || entry === null || Array.isArray(entry)) return [];
        const event = entry as Record<string, unknown>;
        if (event.finished !== true) return [];
        if (!Number.isSafeInteger(event.id) || (event.id as number) < 1) {
            throw new Error("FPL finished gameweek has an invalid identifier.");
        }
        if (typeof event.deadline_time !== "string" || !Number.isFinite(Date.parse(event.deadline_time))) {
            throw new Error("FPL finished gameweek has an invalid deadline.");
        }
        return [{
            gameweek: event.id as number,
            deadlineTime: new Date(event.deadline_time).toISOString(),
        }];
    }).sort((left, right) => left.gameweek - right.gameweek);
}

export async function getFinishedGameweeks(): Promise<FinishedGameweek[]> {
    const response = await fetch("https://fantasy.premierleague.com/api/bootstrap-static/", {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`FPL API returned HTTP ${response.status}.`);
    return parseFinishedGameweeks(await response.json());
}

export function parseFantasyPlayerNews(value: unknown): FantasyPlayerNews[] {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw new Error("FPL bootstrap response is missing its player registry.");
    }

    const elements = (value as { elements?: unknown }).elements;
    if (!Array.isArray(elements)) {
        throw new Error("FPL bootstrap response is missing its player registry.");
    }

    return elements.flatMap((entry): FantasyPlayerNews[] => {
        if (typeof entry !== "object" || entry === null || Array.isArray(entry)) return [];
        const player = entry as Record<string, unknown>;
        if (!Number.isSafeInteger(player.id) || (player.id as number) <= 0) return [];

        const name = typeof player.web_name === "string" ? player.web_name.trim() : "";
        const news = typeof player.news === "string" ? player.news.trim() : "";
        if (!name || !news) return [];

        const added = typeof player.news_added === "string" && Number.isFinite(Date.parse(player.news_added))
            ? new Date(player.news_added).toISOString()
            : "";

        return [{
            title: `${name}: ${news}`,
            url: `https://fantasy.premierleague.com/players/${player.id}`,
            source: "Fantasy Premier League",
            publishedAt: added,
        }];
    }).sort((left, right) => {
        if (!left.publishedAt) return right.publishedAt ? 1 : 0;
        if (!right.publishedAt) return -1;
        return right.publishedAt.localeCompare(left.publishedAt);
    }).slice(0, 12);
}

export async function getFantasyPlayerNews(): Promise<FantasyPlayerNews[]> {
    const response = await fetch("https://fantasy.premierleague.com/api/bootstrap-static/", {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`FPL API returned HTTP ${response.status}.`);
    return parseFantasyPlayerNews(await response.json());
}

export async function syncPlayersToSql(): Promise<{ synced: number; updated: number; errors: string[] }> {
    const response = await fetch("https://fantasy.premierleague.com/api/bootstrap-static/", {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`FPL API returned HTTP ${response.status}.`);

    const payload = await response.json() as FplBootstrapResponse;
    if (!Array.isArray(payload.elements) || !Array.isArray(payload.teams)) {
        throw new Error("FPL bootstrap response is missing its player or team registry.");
    }

    const teams = new Map(payload.teams.map((team) => [team.id, team.short_name || team.name]));
    const players: FantasyPlayerInput[] = payload.elements.map((player) => {
        const position = POSITION_BY_ELEMENT[player.element_type];
        if (!position) throw new Error(`Unsupported FPL position ${player.element_type} for player ${player.id}.`);
        const firstName = player.first_name.trim();
        const lastName = player.second_name.trim();

        return {
            id: `player_${player.id}`,
            fplId: player.id,
            name: `${firstName} ${lastName}`.trim(),
            firstName,
            lastName,
            position,
            team: teams.get(player.team) || "UNK",
            teamId: player.team,
            price: player.now_cost / 10,
            selectedByPercent: parseFplNumber(player.selected_by_percent),
            chanceOfPlayingNext: player.chance_of_playing_next_round,
            form: parseFplNumber(player.form),
            pointsPerGame: parseFplNumber(player.points_per_game),
            totalPoints: player.total_points,
        };
    });

    const result = await syncFantasyPlayers(players);
    console.info(`FPL SQL registry sync completed: ${result.synced} inserted, ${result.updated} refreshed.`);
    return { ...result, errors: [] };
}
