import { normalizeStartingIds } from './lineup-selection.js';

const FORMATIONS = new Set(['3-4-3', '3-5-2', '4-3-3', '4-4-2', '4-5-1', '5-2-3', '5-3-2', '5-4-1']);
const DEFAULT_GAME = { formation: '3-4-3', captainId: null, freeTransfers: 1, transferHits: 0 };

export function normalizeGame(value = {}) {
    return {
        formation: FORMATIONS.has(value.formation) ? value.formation : '3-4-3',
        captainId: value.captainId ? String(value.captainId) : null,
        freeTransfers: clamp(Number(value.freeTransfers ?? 1), 0, 5),
        transferHits: Math.max(0, Number(value.transferHits ?? 0)),
    };
}

export function currentSeasonKey(date = new Date()) {
    const startYear = date.getMonth() >= 7 ? date.getFullYear() : date.getFullYear() - 1;
    return `${startYear}/${String(startYear + 1).slice(-2)}`;
}

export function restoreGuestSquad(saved, players, guestId) {
    if (!saved || !Array.isArray(saved.playerIds)) return null;

    const availableIds = new Set(players.map((player) => player.id));
    const playerIds = [...new Set(saved.playerIds.map(String).filter((id) => availableIds.has(id)))];
    const selectedIds = new Set(playerIds);
    const selectedPlayers = players.filter((player) => selectedIds.has(player.id));
    const game = normalizeGame(saved.game && typeof saved.game === 'object' ? saved.game : DEFAULT_GAME);
    const rosterLock = saved.rosterLock?.confirmedAt && playerIds.length === 15
        ? {
            seasonKey: String(saved.rosterLock.seasonKey || currentSeasonKey()),
            confirmedAt: String(saved.rosterLock.confirmedAt),
            playerIds,
            localOnly: true,
        }
        : null;
    const gameweekPick = saved.gameweekPick && typeof saved.gameweekPick === 'object'
        ? saved.gameweekPick
        : null;
    const startingIds = normalizeStartingIds(
        selectedPlayers,
        game.formation,
        gameweekPick?.startingPlayerIds || saved.startingPlayerIds,
    );
    if (!startingIds.includes(game.captainId)) game.captainId = null;

    return {
        players: players.map((player) => selectedIds.has(player.id)
            ? { ...player, draftedBy: guestId, status: 'drafted' }
            : player),
        selectedIds,
        startingIds,
        game,
        rosterLock,
        gameweekPick,
        autoPickUsed: Boolean(saved.autoPickUsed),
    };
}

function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}
