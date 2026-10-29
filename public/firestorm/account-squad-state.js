const PRIVATE_SQUAD_STORAGE_KEYS = [
    'firestorm.selectedIds',
    'firestorm.startingIds',
    'firestorm.game',
];

export function clearAccountSquadState(state, storage = globalThis.localStorage) {
    state.selectedIds = new Set();
    state.startingIds = [];
    state.game = { formation: '3-4-3', captainId: null, freeTransfers: 1, transferHits: 0 };
    state.gameweekPick = null;
    state.gameweekWindow = null;
    state.gameweekName = '';
    state.managerLineup = null;
    state.managerLineupUserId = null;
    state.managerLineupGameweek = null;
    state.managerLineupLoading = false;
    state.managerLineupError = '';
    state.rosterLock = null;
    state.rosterLockSaving = false;
    state.autoPicking = false;
    state.autoPickUsed = false;
    state.rosterActionError = '';
    state.lineupSaving = false;
    state.lineupSelectionError = '';
    state.transferOutId = null;

    for (const key of PRIVATE_SQUAD_STORAGE_KEYS) {
        storage.removeItem(key);
    }
}
