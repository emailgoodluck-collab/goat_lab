import { syncFantasyPlayers, type FantasyPlayerInput } from "./fantasy-sql.js";

interface FplPlayer {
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

interface FplBootstrapResponse {
    elements: FplPlayer[];
    teams: Array<{ id: number; name: string; short_name: string }>;
}

const POSITION_BY_ELEMENT: Record<number, string> = {
    1: "GK",
    2: "DEF",
    3: "MID",
    4: "FW",
};

function parseFplNumber(value: string): number {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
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
