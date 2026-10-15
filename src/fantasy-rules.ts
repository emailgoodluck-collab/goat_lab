export const SQUAD_SIZE = 15;
export const SQUAD_BUDGET = 200;

export const POSITION_LIMITS = {
    GK: 2,
    DEF: 5,
    MID: 5,
    FW: 3,
} as const;

export type FantasyPosition = keyof typeof POSITION_LIMITS;

export interface SquadPlayer {
    id: string;
    position: string;
    team: string;
    price: number;
}

const STARTING_FORMATIONS = new Set([
    "3-4-3",
    "3-5-2",
    "4-3-3",
    "4-4-2",
    "4-5-1",
    "5-2-3",
    "5-3-2",
    "5-4-1",
]);

export function validateSquadAddition(squad: SquadPlayer[], player: SquadPlayer): string | null {
    if (!isValidPlayer(player)) return "invalid_player";
    if (
        squad.length > SQUAD_SIZE
        || new Set(squad.map((existing) => existing.id)).size !== squad.length
        || squad.some((existing) => !isValidPlayer(existing))
    ) {
        return "invalid_squad";
    }
    if (squad.some((existing) => existing.id === player.id)) return "player_already_in_squad";
    if (squad.length >= SQUAD_SIZE) return "squad_limit_reached";
    if (squad.reduce((total, existing) => total + existing.price, 0) > SQUAD_BUDGET) return "invalid_squad";
    if (Object.entries(POSITION_LIMITS).some(([position, limit]) => (
        squad.filter((existing) => existing.position === position).length > limit
    ))) {
        return "invalid_squad";
    }
    if (squad.some((existing) => squad.filter((candidate) => candidate.team === existing.team).length > 3)) {
        return "invalid_squad";
    }

    const positionLimit = POSITION_LIMITS[player.position as FantasyPosition];
    if (positionLimit === undefined) return "invalid_player_position";
    if (squad.filter((existing) => existing.position === player.position).length >= positionLimit) {
        return "position_limit_reached";
    }
    if (squad.filter((existing) => existing.team === player.team).length >= 3) {
        return "team_limit_reached";
    }
    if (squad.reduce((total, existing) => total + existing.price, player.price) > SQUAD_BUDGET) {
        return "budget_exceeded";
    }

    return null;
}

export function validateConfirmedSquad(
    squad: SquadPlayer[],
    startingPlayerIds: string[],
    formation: string,
    captainId: string,
): string | null {
    const squadIssue = validateSeasonSquad(squad);
    if (squadIssue) return squadIssue;

    if (!STARTING_FORMATIONS.has(formation)) return "invalid_formation";

    const startingIds = new Set(startingPlayerIds);
    if (startingIds.size !== 11 || startingPlayerIds.length !== 11 || startingPlayerIds.some((id) => !squad.some((player) => player.id === id))) {
        return "invalid_starting_xi";
    }

    const starters = squad.filter((player) => startingIds.has(player.id));
    const [defenders, midfielders, forwards] = formation.split("-").map(Number);
    const starterCounts = countPositions(starters);
    if (
        starterCounts.GK !== 1
        || starterCounts.DEF !== defenders
        || starterCounts.MID !== midfielders
        || starterCounts.FW !== forwards
    ) {
        return "invalid_starting_xi";
    }
    if (!startingIds.has(captainId)) return "captain_must_start";

    return null;
}

export function validateSeasonSquad(squad: SquadPlayer[]): string | null {
    if (squad.length !== SQUAD_SIZE || new Set(squad.map((player) => player.id)).size !== SQUAD_SIZE) {
        return "invalid_squad_composition";
    }

    const requiredCounts: Record<FantasyPosition, number> = {
        GK: 2,
        DEF: 5,
        MID: 5,
        FW: 3,
    };
    const counts = countPositions(squad);
    if (Object.entries(requiredCounts).some(([position, count]) => counts[position as FantasyPosition] !== count)) {
        return "invalid_squad_composition";
    }
    if (squad.some((player) => !isValidPlayer(player)) || squad.reduce((total, player) => total + player.price, 0) > SQUAD_BUDGET) {
        return "invalid_squad";
    }
    if (squad.some((player) => squad.filter((candidate) => candidate.team === player.team).length > 3)) {
        return "team_limit_reached";
    }
    return null;
}

function countPositions(players: SquadPlayer[]): Record<FantasyPosition, number> {
    return players.reduce((counts, player) => {
        if (player.position in counts) {
            counts[player.position as FantasyPosition]++;
        }
        return counts;
    }, { GK: 0, DEF: 0, MID: 0, FW: 0 });
}

function isValidPlayer(player: SquadPlayer): boolean {
    return player.id.length > 0
        && player.team.length > 0
        && player.position in POSITION_LIMITS
        && Number.isFinite(player.price)
        && player.price >= 0;
}
