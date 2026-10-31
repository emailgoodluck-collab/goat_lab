export interface ArenaFixture {
    id: number;
    gameweek: number;
    kickoffTime: string | null;
    homeTeam: string;
    awayTeam: string;
    homeScore: number | null;
    awayScore: number | null;
    minutes: number;
    started: boolean;
    finished: boolean;
    status: string;
}

export interface ArenaLiveScores {
    gameweek: number;
    gameweekName: string;
    fixtures: ArenaFixture[];
    source: "Official Fantasy Premier League fixture feed";
    fetchedAt: string;
}

interface BootstrapResponse {
    events: Array<{
        id: number;
        name: string;
        is_current: boolean;
        is_next?: boolean;
        finished: boolean;
    }>;
    teams: Array<{ id: number; name: string; short_name: string }>;
}

interface FixtureResponse {
    id: number;
    event: number | null;
    kickoff_time: string | null;
    team_h: number;
    team_a: number;
    team_h_score: number | null;
    team_a_score: number | null;
    minutes: number;
    started: boolean;
    finished: boolean;
    finished_provisional?: boolean;
}

const CACHE_DURATION_MS = 30_000;
const liveScoreCache = new Map<number, { expiresAt: number; value: ArenaLiveScores }>();
const liveScoreRequests = new Map<number, Promise<ArenaLiveScores>>();

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseScore(value: unknown): number | null {
    if (value === null) return null;
    if (!Number.isSafeInteger(value) || (value as number) < 0) {
        throw new Error("FPL fixture response contains an invalid score.");
    }
    return value as number;
}

function fixtureStatus(fixture: FixtureResponse): string {
    if (fixture.finished) {
        return fixture.finished_provisional ? "FT · provisional" : "FT";
    }
    if (fixture.started) {
        return fixture.minutes > 0 ? `LIVE · ${fixture.minutes}'` : "LIVE";
    }
    return "Scheduled";
}

export function parseArenaFixtures(
    value: unknown,
    gameweek: number,
    teams: Array<{ id: number; name: string; short_name: string }>,
): ArenaFixture[] {
    if (!Array.isArray(value)) throw new Error("FPL fixture response is not a list.");
    const teamNames = new Map<number, string>();
    for (const team of teams) {
        if (!Number.isSafeInteger(team.id) || team.id < 1
            || typeof team.name !== "string" || !team.name.trim()
            || typeof team.short_name !== "string") {
            throw new Error("FPL bootstrap response contains an invalid team.");
        }
        teamNames.set(team.id, team.short_name.trim() || team.name.trim());
    }

    return value.map((entry): ArenaFixture => {
        if (!isRecord(entry)) throw new Error("FPL fixture response contains an invalid fixture.");
        const fixture = entry as unknown as FixtureResponse;
        if (!Number.isSafeInteger(fixture.id) || fixture.id < 1
            || fixture.event !== gameweek
            || !Number.isSafeInteger(fixture.team_h) || !teamNames.has(fixture.team_h)
            || !Number.isSafeInteger(fixture.team_a) || !teamNames.has(fixture.team_a)
            || !Number.isSafeInteger(fixture.minutes) || fixture.minutes < 0
            || typeof fixture.started !== "boolean" || typeof fixture.finished !== "boolean") {
            throw new Error("FPL fixture response contains invalid match data.");
        }
        const kickoffTime = fixture.kickoff_time === null
            ? null
            : typeof fixture.kickoff_time === "string" && Number.isFinite(Date.parse(fixture.kickoff_time))
                ? new Date(fixture.kickoff_time).toISOString()
                : (() => { throw new Error("FPL fixture response contains an invalid kickoff time."); })();
        return {
            id: fixture.id,
            gameweek,
            kickoffTime,
            homeTeam: teamNames.get(fixture.team_h) as string,
            awayTeam: teamNames.get(fixture.team_a) as string,
            homeScore: parseScore(fixture.team_h_score),
            awayScore: parseScore(fixture.team_a_score),
            minutes: fixture.minutes,
            started: fixture.started,
            finished: fixture.finished,
            status: fixtureStatus(fixture),
        };
    }).sort((left, right) => {
        if (!left.kickoffTime) return right.kickoffTime ? 1 : 0;
        if (!right.kickoffTime) return -1;
        return left.kickoffTime.localeCompare(right.kickoffTime);
    });
}

async function fetchFplJson<T>(url: string): Promise<T> {
    const response = await fetch(url, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Official FPL fixture feed returned HTTP ${response.status}.`);
    return await response.json() as T;
}

function selectGameweek(bootstrap: BootstrapResponse, requestedGameweek?: number) {
    if (!Array.isArray(bootstrap.events) || !Array.isArray(bootstrap.teams)) {
        throw new Error("FPL bootstrap response is missing event or team data.");
    }
    const event = requestedGameweek
        ? bootstrap.events.find((candidate) => candidate.id === requestedGameweek)
        : bootstrap.events.find((candidate) => candidate.is_current && !candidate.finished)
            || bootstrap.events.find((candidate) => candidate.is_next)
            || bootstrap.events.find((candidate) => candidate.is_current)
            || [...bootstrap.events].sort((left, right) => right.id - left.id)
                .find((candidate) => !candidate.finished);
    if (!event) throw new Error("Official FPL feed has no current or next gameweek.");
    return event;
}

async function loadArenaLiveScores(requestedGameweek?: number): Promise<ArenaLiveScores> {
    const bootstrap = await fetchFplJson<BootstrapResponse>(
        "https://fantasy.premierleague.com/api/bootstrap-static/",
    );
    const event = selectGameweek(bootstrap, requestedGameweek);
    const fixtures = await fetchFplJson<unknown>(
        `https://fantasy.premierleague.com/api/fixtures/?event=${event.id}`,
    );
    return {
        gameweek: event.id,
        gameweekName: event.name,
        fixtures: parseArenaFixtures(fixtures, event.id, bootstrap.teams),
        source: "Official Fantasy Premier League fixture feed",
        fetchedAt: new Date().toISOString(),
    };
}

export async function getArenaLiveScores(requestedGameweek?: number): Promise<ArenaLiveScores> {
    if (requestedGameweek !== undefined
        && (!Number.isSafeInteger(requestedGameweek) || requestedGameweek < 1 || requestedGameweek > 100)) {
        throw new Error("invalid_gameweek");
    }
    const cacheKey = requestedGameweek ?? 0;
    const cached = liveScoreCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) return cached.value;

    let request = liveScoreRequests.get(cacheKey);
    if (!request) {
        request = loadArenaLiveScores(requestedGameweek).then((value) => {
            liveScoreCache.set(cacheKey, { value, expiresAt: Date.now() + CACHE_DURATION_MS });
            return value;
        }).finally(() => {
            liveScoreRequests.delete(cacheKey);
        });
        liveScoreRequests.set(cacheKey, request);
    }
    return request;
}
