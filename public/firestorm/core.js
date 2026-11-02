import { getFantasyIdToken, getFantasyUser } from './auth.js?v=20261014-auth-session-race-2';
import { buildAutoPick, normalizeStartingIds, toggleStartingId } from './lineup-selection.js?v=20261009-roster-lock-1';
import { fetchWithTransientRetry } from './api-fetch.js?v=20261009-api-warmup-1';
import { clearAccountSquadState } from './account-squad-state.js?v=20261028-weekly-lineup-1';
import {
    currentSeasonKey,
    normalizeGame as normalizeGameState,
    restoreGuestSquad as restoreGuestSquadState,
} from './guest-squad-state.js?v=20261014-guest-draft-3';

const API_BASE = String(window.__FANTASY_API_BASE__ || '/api').replace(/\/+$/, '');
const POSITION_ORDER = { GK: 1, DEF: 2, MID: 3, FW: 4 };
const SQUAD_POSITION_LIMITS = { GK: 2, DEF: 5, MID: 5, FW: 3 };

const LS_KEYS = {
    guestId: 'firestorm.guestId',
    selectedIds: 'firestorm.selectedIds',
    startingIds: 'firestorm.startingIds',
    chat: 'firestorm.chat',
    arcade: 'firestorm.arcade',
    account: 'firestorm.account',
    wallet: 'firestorm.wallet',
    session: 'firestorm.session',
    game: 'firestorm.game',
    activePlayer: 'firestorm.activePlayer',
    forumRoom: 'firestorm.forumRoom',
    filter: 'firestorm.filter',
    query: 'firestorm.query',
    guestSquad: 'firestorm.guestSquad.v1',
};

const DEFAULT_ARCADE = {
    score: 0,
    streak: 0,
    round: 1,
    answers: {},
};

const DEFAULT_ACCOUNT = {
    displayName: 'New manager',
    bio: '',
    payoutAddress: '',
    payoutNetwork: '',
    trustScore: 28,
    xp: 0,
    level: 1,
    accountLock: 'account-bound',
    createdAt: new Date().toISOString(),
    lastActiveAt: new Date().toISOString(),
};

const DEFAULT_WALLET = {
    coins: 0,
    fundedCoins: 0,
    availableYieldUnits: 0,
    pendingYieldUnits: 0,
    claimedYieldUnits: 0,
    skipMode: true,
};

const DEFAULT_GAME = { formation: '3-4-3', captainId: null, freeTransfers: 1, transferHits: 0 };
const SQUAD_BUDGET = 200;

const ARCADE_QUESTIONS = [
    {
        id: 'ovr',
        prompt: 'Which trait moves OVR fastest in Firestorm?',
        choices: [
            { id: 'form', label: 'Recent form', correct: true, points: 12 },
            { id: 'budget', label: 'Budget only', correct: false, points: 0 },
            { id: 'badge', label: 'Club badge', correct: false, points: 0 },
        ],
    },
    {
        id: 'radar',
        prompt: 'Which node expands the growth radar most directly?',
        choices: [
            { id: 'progression', label: 'Progression', correct: true, points: 12 },
            { id: 'chat', label: 'Forum chatter', correct: false, points: 0 },
            { id: 'noise', label: 'Random noise', correct: false, points: 0 },
        ],
    },
    {
        id: 'draft',
        prompt: 'What happens when the squad is full?',
        choices: [
            { id: 'lock', label: 'The board locks at 11', correct: true, points: 12 },
            { id: 'reset', label: 'Everything resets', correct: false, points: 0 },
            { id: 'ignore', label: 'Nothing changes', correct: false, points: 0 },
        ],
    },
];

export function createFirestormCore() {
    const state = {
        players: [],
        selectedIds: new Set(),
        startingIds: [],
        activePlayerId: localStorage.getItem(LS_KEYS.activePlayer) || null,
        guestId: ensureGuestId(),
        loading: false,
        error: null,
        filter: localStorage.getItem(LS_KEYS.filter) || 'all',
        query: localStorage.getItem(LS_KEYS.query) || '',
        chat: migrateChatRooms(loadJson(LS_KEYS.chat, [])),
        forumRoom: normalizeForumRoom(localStorage.getItem(LS_KEYS.forumRoom) || 'banter-ground'),
        forumError: '',
        forumLoading: false,
        forumReplies: {},
        forumReplyLoadingIds: new Set(),
        forumExpandedPostIds: new Set(),
        communityLeaderboard: [],
        communityManagers: [],
        communityManagersError: '',
        managerLineup: null,
        managerLineupUserId: null,
        managerLineupGameweek: null,
        managerLineupLoading: false,
        managerLineupError: '',
        leaderboardGameweek: null,
        leaderboardGameweekName: '',
        leaderboardError: '',
        archiveGameweeks: [],
        archiveSelectedGameweek: null,
        archiveScores: [],
        archiveManagers: [],
        archiveManagerError: '',
        archiveError: '',
        archiveLoading: false,
        challengeRequests: { incoming: [], outgoing: [] },
        challengeError: '',
        challengeStandings: { weekly: null, monthly: null },
        challengeStandingsError: '',
        wagers: { weeklyPool: null, monthlyPool: null, myWagers: [], incoming: [] },
        wagerError: '',
        wagerMessage: '',
        wagerBusy: false,
        wagerCreateKey: '',
        walletError: '',
        walletConversionError: '',
        walletConversionMessage: '',
        walletConverting: false,
        walletLedgerEntries: [],
        engagementActivity: null,
        engagementError: '',
        withdrawalRequests: [],
        withdrawalError: '',
        withdrawalMessage: '',
        withdrawalRequesting: false,
        withdrawalIdempotencyKey: '',
        withdrawalIdempotencyAmountMinor: null,
        walletExists: false,
        accountIdentity: null,
        profileError: '',
        profileSaving: false,
        profileSaved: false,
        progressionError: '',
        progressionLoaded: false,
        currentUserId: null,
        arcade: normalizeArcade(loadJson(LS_KEYS.arcade, DEFAULT_ARCADE)),
        account: normalizeAccount(loadJson(LS_KEYS.account, DEFAULT_ACCOUNT)),
        wallet: normalizeWallet(DEFAULT_WALLET),
        game: normalizeGameState(DEFAULT_GAME),
        authenticated: false,
        gameweekPick: null,
        gameweekWindow: null,
        gameweekName: '',
        rosterLock: null,
        rosterLockSaving: false,
        autoPicking: false,
        autoPickUsed: false,
        rosterActionError: '',
        lineupSaving: false,
        lineupSelectionError: '',
        transferOutId: null,
        communityUserId: null,
    };

    const listeners = new Set();
    let refreshGeneration = 0;
    let managerLineupGeneration = 0;
    let gameweekDeadlineTimer = null;
    let progressionSaveQueue = Promise.resolve();

    function emit() {
        listeners.forEach((listener) => listener(state));
    }

    function onChange(listener) {
        listeners.add(listener);
        return () => listeners.delete(listener);
    }

    async function refresh() {
        const generation = ++refreshGeneration;
        const isCurrentRefresh = () => generation === refreshGeneration;
        state.loading = true;
        state.error = null;
        state.authenticated = false;
        state.currentUserId = null;
        state.accountIdentity = null;
        state.wallet = normalizeWallet(DEFAULT_WALLET);
        state.walletLedgerEntries = [];
        state.engagementActivity = null;
        state.engagementError = '';
        state.walletExists = false;
        state.walletError = '';
        state.withdrawalRequests = [];
        state.withdrawalError = '';
        state.withdrawalMessage = '';
        emit();
        try {
            const user = await getFantasyUser();
            if (!isCurrentRefresh()) return;
            state.authenticated = Boolean(user);
            state.currentUserId = user?.uid || null;
            const withdrawalRetry = user
                ? loadJson(`firestorm.withdrawalRetry.${user.uid}`, null)
                : null;
            const validWithdrawalRetry = typeof withdrawalRetry?.idempotencyKey === 'string'
                && /^[A-Za-z0-9_-]{16,128}$/.test(withdrawalRetry.idempotencyKey)
                && Number.isSafeInteger(withdrawalRetry.amountMinor);
            state.withdrawalIdempotencyKey = validWithdrawalRetry ? withdrawalRetry.idempotencyKey : '';
            state.withdrawalIdempotencyAmountMinor = validWithdrawalRetry ? withdrawalRetry.amountMinor : null;
            state.progressionLoaded = false;
            state.progressionError = '';
            if (!user) {
                clearAccountSquadState(state);
                state.account = normalizeAccount(loadJson(LS_KEYS.account, DEFAULT_ACCOUNT));
                state.arcade = normalizeArcade(loadJson(LS_KEYS.arcade, DEFAULT_ARCADE));
            }
            emit();
            await Promise.all([
                loadAuthenticatedWallet(state, isCurrentRefresh),
                loadAuthenticatedEngagement(state, isCurrentRefresh),
            ]);
            if (!isCurrentRefresh()) return;
            if (user) await loadAuthenticatedWithdrawals(state, isCurrentRefresh);
            if (!isCurrentRefresh()) return;
            if (user) await loadAuthenticatedProfile(state, isCurrentRefresh);
            if (!isCurrentRefresh()) return;
            if (user) await loadAuthenticatedProgress(state, isCurrentRefresh);
            if (!isCurrentRefresh()) return;
            const players = await loadRosterFromServer();
            if (!isCurrentRefresh()) return;
            state.players = players;
            await loadAuthenticatedSquad(state, getSelectedPlayers, isCurrentRefresh);
            if (!isCurrentRefresh()) return;
            syncStartingIds();
            touchAccount();
            if (!state.activePlayerId && state.players.length > 0) {
                state.activePlayerId = state.players[0].id;
            }

            appendSystem(`Loaded ${state.players.length} SQL-backed player records for the ${user ? 'authenticated' : 'local'} board.`);
        } catch (error) {
            if (!isCurrentRefresh()) return;
            state.players = [];
            state.error = error instanceof Error ? error.message : String(error);
            console.error('Fantasy SQL registry refresh failed:', error);
            appendSystem(`Fantasy registry unavailable: ${state.error}`);
        } finally {
            if (isCurrentRefresh()) {
                state.loading = false;
                emit();
            }
        }
    }

    function clearAccountSquad() {
        clearAccountSquadState(state);
        state.authenticated = false;
        emit();
    }

    async function refreshForum(includeManagers = true) {
        if (state.forumLoading) return;
        state.forumError = '';
        state.forumLoading = true;
        emit();
        try {
            state.currentUserId = (await getFantasyUser())?.uid || null;
            const response = await authenticatedRequest('/forum/posts?limit=100');
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(payload.error || `forum_${response.status}`);
            state.chat = Array.isArray(payload.posts) ? payload.posts : [];
        } catch (error) {
            state.forumError = error instanceof Error ? error.message : String(error);
        }
        if (includeManagers) {
            try {
                const response = await authenticatedRequest('/fantasy/managers');
                const payload = await response.json().catch(() => ({}));
                if (!response.ok) throw new Error(payload.error || `fantasy_managers_${response.status}`);
                state.communityManagers = Array.isArray(payload.managers) ? payload.managers : [];
                state.communityManagersError = '';
            } catch (error) {
                state.communityManagersError = error instanceof Error ? error.message : String(error);
            }
        }
        state.forumLoading = false;
        emit();
    }

    async function refreshLeaderboard() {
        state.leaderboardError = '';
        try {
            const response = await authenticatedRequest('/fantasy/leaderboard');
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(payload.error || `leaderboard_${response.status}`);
            state.communityLeaderboard = Array.isArray(payload.rankings) ? payload.rankings : [];
            state.leaderboardGameweek = Number(payload.gameweek) || null;
            state.leaderboardGameweekName = String(payload.gameweekName || '');
            const selectedManager = state.communityLeaderboard.some(
                (manager) => String(manager.userId) === String(state.communityUserId),
            )
                ? state.communityUserId
                : state.communityLeaderboard[0]?.userId || null;
            if (selectedManager) {
                state.communityUserId = selectedManager;
                await loadManagerLineup(selectedManager, state.leaderboardGameweek);
            } else {
                state.managerLineup = null;
                state.managerLineupUserId = null;
                state.managerLineupGameweek = state.leaderboardGameweek;
            }
        } catch (error) {
            state.leaderboardError = error instanceof Error ? error.message : String(error);
        }
        emit();
    }

    async function loadManagerLineup(userId, gameweek) {
        const managerId = String(userId || '');
        const selectedGameweek = Number(gameweek);
        const generation = ++managerLineupGeneration;
        if (!managerId || !Number.isSafeInteger(selectedGameweek) || selectedGameweek < 1) {
            state.managerLineup = null;
            state.managerLineupUserId = null;
            state.managerLineupGameweek = null;
            state.managerLineupLoading = false;
            state.managerLineupError = '';
            emit();
            return;
        }

        state.managerLineup = null;
        state.managerLineupUserId = managerId;
        state.managerLineupGameweek = selectedGameweek;
        state.managerLineupLoading = true;
        state.managerLineupError = '';
        emit();
        try {
            const response = await authenticatedRequest(
                `/fantasy/managers/${encodeURIComponent(managerId)}/gameweeks/${selectedGameweek}/lineup`,
            );
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(payload.error || `manager_lineup_${response.status}`);
            if (generation !== managerLineupGeneration) return;
            state.managerLineup = payload;
        } catch (error) {
            if (generation !== managerLineupGeneration) return;
            state.managerLineupError = error instanceof Error ? error.message : String(error);
        } finally {
            if (generation === managerLineupGeneration) {
                state.managerLineupLoading = false;
                emit();
            }
        }
    }

    async function loadArchivedManagerScores(gameweek) {
        try {
            const response = await authenticatedRequest(`/fantasy/history/${gameweek}/managers`);
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(payload.error || `fantasy_manager_history_${response.status}`);
            state.archiveManagers = Array.isArray(payload.rankings) ? payload.rankings : [];
            state.archiveManagerError = '';
        } catch (error) {
            state.archiveManagers = [];
            state.archiveManagerError = error instanceof Error ? error.message : String(error);
        }
    }

    async function refreshHistory(gameweek = null) {
        state.archiveLoading = true;
        state.archiveError = '';
        state.archiveScores = [];
        state.archiveManagers = [];
        state.archiveManagerError = '';
        emit();
        try {
            const response = await authenticatedRequest('/fantasy/history');
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(payload.error || `fantasy_history_${response.status}`);
            state.archiveGameweeks = Array.isArray(payload.gameweeks) ? payload.gameweeks : [];
            const requestedGameweek = Number(gameweek);
            const selected = state.archiveGameweeks.find((item) => item.gameweek === requestedGameweek)
                || state.archiveGameweeks[0]
                || null;
            state.archiveSelectedGameweek = selected?.gameweek ?? null;
            if (state.managerLineupGameweek !== state.archiveSelectedGameweek) {
                state.managerLineup = null;
                state.managerLineupUserId = null;
                state.managerLineupGameweek = state.archiveSelectedGameweek;
                state.managerLineupError = '';
            }
            if (selected) {
                const [scoresResponse] = await Promise.all([
                    authenticatedRequest(`/fantasy/history/${selected.gameweek}/scores`),
                    loadArchivedManagerScores(selected.gameweek),
                ]);
                const scoresPayload = await scoresResponse.json().catch(() => ({}));
                if (!scoresResponse.ok) throw new Error(scoresPayload.error || `fantasy_history_${scoresResponse.status}`);
                state.archiveScores = Array.isArray(scoresPayload.scores) ? scoresPayload.scores : [];
            } else {
                state.archiveScores = [];
                state.archiveManagers = [];
                state.archiveManagerError = '';
            }
        } catch (error) {
            state.archiveError = error instanceof Error ? error.message : String(error);
        } finally {
            state.archiveLoading = false;
            emit();
        }
    }

    async function selectHistoryGameweek(gameweek) {
        const selected = state.archiveGameweeks.find((item) => item.gameweek === Number(gameweek));
        if (!selected || state.archiveLoading) return;
        state.archiveSelectedGameweek = selected.gameweek;
        state.managerLineup = null;
        state.managerLineupUserId = null;
        state.managerLineupGameweek = selected.gameweek;
        state.managerLineupError = '';
        state.archiveScores = [];
        state.archiveManagers = [];
        state.archiveManagerError = '';
        state.archiveError = '';
        state.archiveLoading = true;
        emit();
        try {
            const [scoresResponse] = await Promise.all([
                authenticatedRequest(`/fantasy/history/${selected.gameweek}/scores`),
                loadArchivedManagerScores(selected.gameweek),
            ]);
            const scoresPayload = await scoresResponse.json().catch(() => ({}));
            if (!scoresResponse.ok) throw new Error(scoresPayload.error || `fantasy_history_${scoresResponse.status}`);
            state.archiveScores = Array.isArray(scoresPayload.scores) ? scoresPayload.scores : [];
        } catch (error) {
            state.archiveError = error instanceof Error ? error.message : String(error);
        } finally {
            state.archiveLoading = false;
            emit();
        }
    }

    async function loadForumReplies(postId) {
        if (state.forumExpandedPostIds.has(postId)) {
            state.forumExpandedPostIds.delete(postId);
            emit();
            return;
        }

        state.forumExpandedPostIds.add(postId);
        state.forumReplyLoadingIds.add(postId);
        emit();
        try {
            const response = await authenticatedRequest(`/forum/posts/${encodeURIComponent(postId)}/replies`);
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(payload.error || `forum_replies_${response.status}`);
            state.forumReplies[postId] = Array.isArray(payload.replies) ? payload.replies : [];
        } catch (error) {
            state.forumError = error instanceof Error ? error.message : String(error);
        } finally {
            state.forumReplyLoadingIds.delete(postId);
            emit();
        }
    }

    function getActivePlayer() {
        return state.players.find((player) => player.id === state.activePlayerId)
            || getSelectedPlayers()[0]
            || state.players[0]
            || null;
    }

    function getSelectedPlayers() {
        return Array.from(state.selectedIds)
            .map((id) => state.players.find((player) => player.id === id))
            .filter(Boolean);
    }

    function syncStartingIds(startingIds = state.startingIds) {
        state.startingIds = normalizeStartingIds(getSelectedPlayers(), state.game.formation, startingIds);
        saveStartingIds();
    }

    function getFilteredPlayers() {
        return state.players.filter((player) => {
            const matchesFilter = state.filter === 'all' ? true : player.position === state.filter;
            const haystack = `${player.name} ${player.team} ${player.position}`.toLowerCase();
            const matchesQuery = state.query ? haystack.includes(state.query) : true;
            return matchesFilter && matchesQuery;
        });
    }

    function getBudgetRemaining() {
        const selected = getSelectedPlayers();
        const spent = selected.reduce((sum, player) => sum + Number(player.price ?? 0), 0);
        return SQUAD_BUDGET - spent;
    }

    function getAvailableYieldUnits() {
        return Number(state.wallet.availableYieldUnits ?? 0);
    }

    function getPendingYieldUnits() {
        return Number(state.wallet.pendingYieldUnits ?? 0);
    }

    function getClaimedYieldUnits() {
        return Number(state.wallet.claimedYieldUnits ?? 0);
    }

    function getAverageOvr() {
        const selected = getSelectedPlayers();
        if (!selected.length) return null;
        return selected.reduce((sum, player) => sum + player.stats.ovr, 0) / selected.length;
    }

    function getProgressionPercent() {
        return clamp(Math.round((state.account.xp % 100) + Math.min(25, state.account.trustScore / 4)), 8, 100);
    }

    function getProgressionLabel() {
        const stars = Math.ceil(getProgressionPercent() / 10);
        return ['Novice', 'Scout', 'Contender', 'Challenger', 'Vanguard', 'Strategist', 'Elite', 'Legend', 'Mythic', 'Apex'][stars - 1];
    }

    async function togglePlayer(playerId) {
        if (state.autoPicking || state.rosterLockSaving) return;
        const player = state.players.find((candidate) => candidate.id === playerId);
        if (!player) return;

        const selected = state.selectedIds.has(playerId);
        const locked = Boolean(player.draftedBy) && player.draftedBy !== state.guestId && !selected;
        if (locked) {
            appendSystem(`${player.name} is already locked by another manager.`);
            emit();
            return;
        }

        if (!selected && state.selectedIds.size >= 15) {
            appendSystem('Squad is full. Choose Transfer out on a selected player before adding a replacement.');
            emit();
            return;
        }

        if (!selected && state.transferOutId) {
            completeTransfer(playerId);
            return;
        }
        if (state.rosterLock) {
            appendSystem('Your season squad is locked. Use Transfer out to make an allowed change.');
            emit();
            return;
        }

        const snapshot = {
            draftedBy: player.draftedBy ?? null,
            draftedAt: player.draftedAt ?? null,
            status: player.status ?? 'available',
        };
        const user = await getFantasyUser();
        if (user) {
            try {
                const endpoint = selected ? 'undraft' : 'draft';
                const response = await authenticatedRequest(`/fantasy/${endpoint}`, {
                    method: 'POST',
                    body: JSON.stringify({ playerId }),
                });
                const payload = await response.json().catch(() => ({}));
                if (!response.ok) {
                    appendSystem(`Draft action failed: ${payload.error || `server_${response.status}`}.`);
                    emit();
                    return;
                }
            } catch (error) {
                appendSystem(`Draft action failed: ${error instanceof Error ? error.message : String(error)}.`);
                emit();
                return;
            }
        }

        if (selected) {
            state.selectedIds.delete(playerId);
            state.startingIds = state.startingIds.filter((id) => id !== playerId);
            if (state.game.captainId === playerId) state.game.captainId = null;
            player.draftedBy = null;
            player.draftedAt = null;
            player.status = 'available';
        } else {
            state.selectedIds.add(playerId);
            player.draftedBy = user ? user.uid : state.guestId;
            player.draftedAt = new Date().toISOString();
            player.status = 'drafted';
        }

        state.activePlayerId = playerId;
        localStorage.setItem(LS_KEYS.activePlayer, playerId);
        saveSelection();
        syncStartingIds();
        saveGame();
        awardAccountProgress(2, 0.65);
        if (state.gameweekPick) state.gameweekPick.status = 'unconfirmed';
        persistGuestSquad();
        appendSystem(`${player.name} ${selected ? 'released' : 'drafted'} ${user ? 'to your saved SQL squad' : 'into this browser-only squad'}.`);
        emit();
    }

    function beginTransfer(playerId) {
        if (!state.rosterLock) {
            appendSystem('Lock your season squad before making transfers.');
            emit();
            return;
        }
        if (!state.selectedIds.has(playerId)) {
            appendSystem('Select a player already in your squad to transfer out.');
            emit();
            return;
        }
        state.filter = 'all';
        state.query = '';
        localStorage.setItem(LS_KEYS.filter, state.filter);
        localStorage.setItem(LS_KEYS.query, state.query);
        state.transferOutId = playerId;
        state.activePlayerId = playerId;
        appendSystem('Transfer out selected. Search all available players or filter by position to choose a replacement.');
        emit();
    }

    function cancelTransfer() {
        state.transferOutId = null;
        appendSystem('Transfer mode cancelled.');
        emit();
    }

    async function completeTransfer(playerId) {
        if (state.autoPicking || state.rosterLockSaving) return;
        const outgoing = state.players.find((candidate) => candidate.id === state.transferOutId);
        const incoming = state.players.find((candidate) => candidate.id === playerId);
        if (!outgoing || !incoming || outgoing.id === incoming.id) {
            appendSystem('Choose a different available player to complete the transfer.');
            emit();
            return;
        }
        if (state.selectedIds.has(incoming.id)) {
            appendSystem('That player is already in your squad. Choose an available replacement.');
            emit();
            return;
        }
        const locked = Boolean(incoming.draftedBy) && incoming.draftedBy !== state.guestId;
        if (locked) {
            appendSystem(`${incoming.name} is already locked by another manager.`);
            emit();
            return;
        }
        const availableBudget = getBudgetRemaining() + Number(outgoing.price ?? 0);
        if (Number(incoming.price ?? 0) > availableBudget) {
            appendSystem(`Transfer blocked: ${incoming.name} costs £${Number(incoming.price ?? 0).toFixed(1)}m but only £${availableBudget.toFixed(1)}m is available.`);
            emit();
            return;
        }
        const remainingSquad = getSelectedPlayers().filter((player) => player.id !== outgoing.id);
        const positionLimit = SQUAD_POSITION_LIMITS[incoming.position];
        if (!positionLimit || remainingSquad.filter((player) => player.position === incoming.position).length >= positionLimit) {
            appendSystem(`Transfer blocked: your squad already has the maximum number of ${incoming.position} players.`);
            emit();
            return;
        }
        if (remainingSquad.filter((player) => player.team === incoming.team).length >= 3) {
            appendSystem(`Transfer blocked: your squad can have no more than 3 players from ${incoming.team}.`);
            emit();
            return;
        }
        const user = await getFantasyUser();
        if (user) {
            try {
                const response = await authenticatedRequest('/fantasy/transfer', {
                    method: 'POST',
                    body: JSON.stringify({ outgoingPlayerId: outgoing.id, incomingPlayerId: incoming.id }),
                });
                if (!response.ok) {
                    const payload = await response.json().catch(() => ({}));
                    appendSystem(`Transfer failed: ${payload.error || `server_${response.status}`}.`);
                    emit();
                    return;
                }
            } catch (error) {
                appendSystem(`Transfer failed: ${error instanceof Error ? error.message : String(error)}.`);
                emit();
                return;
            }
        }
        state.selectedIds.delete(outgoing.id);
        state.selectedIds.add(incoming.id);
        state.startingIds = state.startingIds.filter((id) => id !== outgoing.id);
        outgoing.draftedBy = null;
        outgoing.draftedAt = null;
        outgoing.status = 'available';
        incoming.draftedBy = user ? user.uid : state.guestId;
        incoming.draftedAt = new Date().toISOString();
        incoming.status = 'drafted';
        if (state.game.captainId === outgoing.id) state.game.captainId = incoming.id;
        if (state.game.freeTransfers > 0) state.game.freeTransfers -= 1;
        else state.game.transferHits += 1;
        if (state.rosterLock) state.rosterLock.playerIds = Array.from(state.selectedIds);
        state.transferOutId = null;
        state.activePlayerId = incoming.id;
        saveSelection();
        syncStartingIds();
        saveGame();
        if (state.gameweekPick) state.gameweekPick.status = 'unconfirmed';
        persistGuestSquad();
        appendSystem(`${outgoing.name} transferred out for ${incoming.name}${user ? ' in your saved SQL squad' : ' in this browser-only squad'}.`);
        emit();
    }

    async function clearBoard() {
        if (state.rosterLock) {
            appendSystem('Your season squad is locked. Transfers remain available; the full squad cannot be cleared.');
            emit();
            return;
        }
        const selected = getSelectedPlayers();
        if (!selected.length) {
            appendSystem('No locked players on the board to clear.');
            emit();
            return;
        }

        const user = await getFantasyUser();
        if (user) {
            if (!window.confirm(`Clear all ${selected.length} players from your saved squad? This cannot be undone.`)) return;
            try {
                const response = await authenticatedRequest('/fantasy/squad/clear', { method: 'POST' });
                const payload = await response.json().catch(() => ({}));
                if (!response.ok) {
                    appendSystem(`Squad clear failed: ${payload.error || `server_${response.status}`}.`);
                    emit();
                    return;
                }
            } catch (error) {
                appendSystem(`Squad clear failed: ${error instanceof Error ? error.message : String(error)}.`);
                emit();
                return;
            }
        }

        state.selectedIds = new Set();
        state.startingIds = [];
        state.game.captainId = null;
        state.game.freeTransfers = 1;
        state.game.transferHits = 0;
        state.transferOutId = null;
        saveSelection();
        saveStartingIds();
        saveGame();
        awardAccountProgress(1, 0.3);
        state.gameweekPick = null;
        persistGuestSquad();
        appendSystem(user ? 'Saved squad cleared from SQL.' : 'Browser-only squad cleared.');
        emit();
    }

    async function autoPickSquad() {
        if (state.rosterLock) {
            appendSystem('Your season squad is already locked. Use transfers to change players.');
            emit();
            return;
        }
        const current = getSelectedPlayers();
        if (current.length === 15 && !window.confirm('Replace your current 15-player squad with a different auto-picked squad?')) return;

        const generated = buildAutoPick(
            current.length === 15 ? [] : current,
            state.players,
            Array.from(state.selectedIds),
        );
        if (!generated) {
            state.rosterActionError = 'A different complete squad could not be built from the available players. Keep your current picks or try again.';
            appendSystem(state.rosterActionError);
            emit();
            return;
        }

        state.autoPicking = true;
        state.rosterActionError = '';
        emit();
        try {
            const user = await getFantasyUser();
            const playerIds = generated.map((player) => player.id);
            if (user) {
                const response = await authenticatedRequest('/fantasy/squad/replace', {
                    method: 'POST',
                    body: JSON.stringify({ playerIds }),
                });
                const payload = await response.json().catch(() => ({}));
                if (!response.ok) throw new Error(payload.error || `server_${response.status}`);
            }

            const nextIds = new Set(playerIds);
            state.players.forEach((player) => {
                if (state.selectedIds.has(player.id) && !nextIds.has(player.id)) {
                    player.draftedBy = null;
                    player.draftedAt = null;
                    player.status = 'available';
                }
                if (nextIds.has(player.id)) {
                    player.draftedBy = user ? user.uid : state.guestId;
                    player.draftedAt = new Date().toISOString();
                    player.status = 'drafted';
                }
            });
            state.selectedIds = nextIds;
            state.game.captainId = null;
            state.transferOutId = null;
            state.gameweekPick = null;
            state.activePlayerId = generated[0]?.id || state.activePlayerId;
            state.autoPickUsed = true;
            saveSelection();
            syncStartingIds();
            saveGame();
            persistGuestSquad();
            appendSystem(`Auto-picked a complete 15-player squad${user ? ' and saved it to your account' : ' for this browser'}. You can generate a different one before locking.`);
        } catch (error) {
            state.rosterActionError = describeSquadActionError(error);
            appendSystem(`Auto-pick failed: ${state.rosterActionError}.`);
        } finally {
            state.autoPicking = false;
            emit();
        }
    }

    function canLockSeasonRoster() {
        const squad = getSelectedPlayers();
        if (squad.length !== 15) return false;
        const counts = { GK: 0, DEF: 0, MID: 0, FW: 0 };
        const teamCounts = new Map();
        let budget = 0;
        for (const player of squad) {
            counts[player.position] = (counts[player.position] || 0) + 1;
            teamCounts.set(player.team, (teamCounts.get(player.team) || 0) + 1);
            budget += Number(player.price);
        }
        return counts.GK === 2 && counts.DEF === 5 && counts.MID === 5 && counts.FW === 3
            && [...teamCounts.values()].every((count) => count <= 3)
            && budget <= SQUAD_BUDGET;
    }

    async function lockSeasonRoster() {
        if (state.rosterLock || !canLockSeasonRoster()) {
            appendSystem(state.rosterLock
                ? 'Your season squad has already been locked.'
                : 'Complete a valid 15-player squad before locking registration.');
            emit();
            return;
        }
        const user = await getFantasyUser();
        if (!window.confirm('Lock these 15 players for the season? You can still make transfers, but you cannot clear or rebuild the squad.')) return;

        state.rosterLockSaving = true;
        state.rosterActionError = '';
        emit();
        try {
            if (!user) {
                state.rosterLock = {
                    seasonKey: currentSeasonKey(),
                    confirmedAt: new Date().toISOString(),
                    playerIds: Array.from(state.selectedIds),
                    localOnly: true,
                };
                persistGuestSquad();
                appendSystem('Your season squad is locked in this browser. Sign in to sync it to your account.');
                return;
            }
            const response = await authenticatedRequest('/fantasy/squad/lock', { method: 'POST' });
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(payload.error || `server_${response.status}`);
            if (!payload.rosterLock?.confirmedAt || !Array.isArray(payload.rosterLock.playerIds)) {
                throw new Error('The server did not return the saved season registration.');
            }
            state.rosterLock = payload.rosterLock;
            persistGuestSquad();
            if (state.gameweekPick) state.gameweekPick.status = 'unconfirmed';
            appendSystem('Your 15-player season squad is locked. Transfers remain available; formation and weekly picks are managed separately.');
        } catch (error) {
            state.rosterActionError = describeSquadActionError(error);
            appendSystem(`Season squad was not locked: ${state.rosterActionError}.`);
        } finally {
            state.rosterLockSaving = false;
            emit();
        }
    }

    async function confirmLineup() {
        const user = await getFantasyUser();
        if (isGameweekLocked()) {
            state.lineupSelectionError = 'The gameweek deadline has passed. Your saved lineup is locked until the next gameweek.';
            emit();
            return;
        }
        if (!state.rosterLock) {
            appendSystem('Lock your 15-player season squad before confirming a weekly lineup.');
            emit();
            return;
        }

        const playerIds = Array.from(state.selectedIds);
        const startingPlayerIds = getStartingPlayers().map((player) => player.id);
        if (playerIds.length !== 15 || startingPlayerIds.length !== 11) {
            appendSystem('A complete 15-player squad and valid starting XI are required before confirmation.');
            emit();
            return;
        }
        if (!state.game.captainId || !startingPlayerIds.includes(state.game.captainId)) {
            appendSystem('Choose a captain from your starting XI before confirmation.');
            emit();
            return;
        }

        state.lineupSaving = true;
        emit();
        try {
            let payload = {};
            if (user) {
                const response = await authenticatedRequest('/fantasy/squad/confirm', {
                    method: 'POST',
                    body: JSON.stringify({
                        playerIds,
                        startingPlayerIds,
                        formation: state.game.formation,
                        captainId: state.game.captainId,
                    }),
                });
                payload = await response.json().catch(() => ({}));
                if (!response.ok) {
                    appendSystem(`Lineup confirmation failed: ${payload.error || `server_${response.status}`}.`);
                    return;
                }
            }

            state.gameweekPick = {
                gameweekKey: payload.gameweekKey || 'current',
                gameweekName: payload.gameweekName || state.gameweekName,
                playerIds,
                startingPlayerIds,
                formation: state.game.formation,
                captainId: state.game.captainId,
                status: 'confirmed',
                confirmedAt: payload.confirmedAt || new Date().toISOString(),
            };
            persistGuestSquad();
            appendSystem(user
                ? 'Starting XI confirmed and saved to your account.'
                : 'Starting XI confirmed in this browser. Sign in to sync it to your account.');
        } catch (error) {
            appendSystem(`Lineup confirmation failed: ${error instanceof Error ? error.message : String(error)}.`);
        } finally {
            state.lineupSaving = false;
            emit();
        }
    }

    function getLineupConfirmation() {
        const pick = state.gameweekPick;
        if (!pick || pick.status !== 'confirmed') return null;
        if (isGameweekLocked()) return pick.confirmedAt;
        const sameIds = (left, right) => {
            const a = [...left].sort();
            const b = [...right].sort();
            return a.length === b.length && a.every((id, index) => id === b[index]);
        };
        const currentPlayers = Array.from(state.selectedIds);
        const currentStarters = getStartingPlayers().map((player) => player.id);
        return pick.formation === state.game.formation
            && pick.captainId === state.game.captainId
            && sameIds(pick.playerIds, currentPlayers)
            && sameIds(pick.startingPlayerIds, currentStarters)
            ? pick.confirmedAt
            : null;
    }

    function setFilter(filter) {
        state.filter = filter;
        localStorage.setItem(LS_KEYS.filter, filter);
        emit();
    }

    function setQuery(query) {
        state.query = query;
        localStorage.setItem(LS_KEYS.query, query);
        emit();
    }

    function setActivePlayer(playerId) {
        state.activePlayerId = playerId;
        localStorage.setItem(LS_KEYS.activePlayer, playerId);
        emit();
    }

    function setForumRoom(room) {
        state.forumRoom = normalizeForumRoom(room);
        localStorage.setItem(LS_KEYS.forumRoom, state.forumRoom);
        emit();
    }

    function setFormation(formation) {
        const allowed = ['3-4-3', '3-5-2', '4-3-3', '4-4-2', '4-5-1', '5-2-3', '5-3-2', '5-4-1'];
        if (!allowed.includes(formation)) return;
        if (!state.rosterLock) {
            appendSystem('Lock your season squad first. Formation is managed with your weekly starting XI.');
            emit();
            return;
        }
        if (isGameweekLocked()) {
            state.lineupSelectionError = 'The gameweek deadline has passed. Your saved lineup is locked until the next gameweek.';
            emit();
            return;
        }
        state.game.formation = formation;
        syncStartingIds();
        if (!state.startingIds.includes(state.game.captainId)) state.game.captainId = null;
        saveGame();
        appendSystem(`Formation set to ${formation}. Confirm your XI to save the change.`);
        emit();
    }

    function setCaptain(playerId) {
        if (!state.rosterLock) {
            appendSystem('Lock your season squad before setting a weekly captain.');
            emit();
            return;
        }
        if (isGameweekLocked()) {
            state.lineupSelectionError = 'The gameweek deadline has passed. Your saved lineup is locked until the next gameweek.';
            emit();
            return;
        }
        if (!state.startingIds.includes(playerId)) {
            appendSystem('Choose your captain from the starting XI.');
            emit();
            return;
        }
        state.game.captainId = playerId;
        saveGame();
        const player = state.players.find((entry) => entry.id === playerId);
        appendSystem(`${player?.name || 'Selected player'} is now captain. Confirm your XI to save the change.`);
        emit();
    }

    function getStartingPlayers() {
        const selected = getSelectedPlayers();
        return state.startingIds
            .map((id) => selected.find((player) => player.id === id))
            .filter(Boolean);
    }

    function canConfirmLineup() {
        const starters = getStartingPlayers();
        return !isGameweekLocked()
            && Boolean(state.rosterLock)
            && state.selectedIds.size === 15
            && starters.length === 11
            && starters.some((player) => player.id === state.game.captainId);
    }

    function toggleStartingPlayer(playerId) {
        if (!state.rosterLock) {
            state.lineupSelectionError = 'Lock your 15-player season squad before choosing a weekly starting XI.';
            emit();
            return false;
        }
        if (isGameweekLocked()) {
            state.lineupSelectionError = 'The gameweek deadline has passed. Your saved lineup is locked until the next gameweek.';
            emit();
            return false;
        }
        const result = toggleStartingId(
            getSelectedPlayers(),
            state.startingIds,
            state.game.formation,
            playerId,
        );
        if (result.error) {
            state.lineupSelectionError = result.error;
            appendSystem(result.error);
            emit();
            return false;
        }

        state.lineupSelectionError = '';
        state.startingIds = result.startingIds;
        saveStartingIds();
        if (!state.startingIds.includes(state.game.captainId)) state.game.captainId = null;
        saveGame();
        if (state.gameweekPick) state.gameweekPick.status = 'unconfirmed';
        persistGuestSquad();
        emit();
        return true;
    }

    function isGameweekLocked() {
        const deadline = Date.parse(state.gameweekWindow?.deadline || '');
        return Number.isFinite(deadline) && Date.now() >= deadline;
    }

    function scheduleGameweekDeadline(deadline) {
        if (gameweekDeadlineTimer) clearTimeout(gameweekDeadlineTimer);
        const timestamp = Date.parse(deadline || '');
        if (!Number.isFinite(timestamp)) return;
        const delay = timestamp - Date.now();
        if (delay <= 0) {
            emit();
            return;
        }
        gameweekDeadlineTimer = setTimeout(() => {
            state.lineupSelectionError = 'The gameweek deadline has passed. Your saved lineup is now locked.';
            if (state.authenticated) {
                void refresh();
            } else {
                emit();
            }
        }, Math.min(delay + 10, 2_147_000_000));
    }

    function getCommunityLeaderboard(count = 100) {
        return state.communityLeaderboard.slice(0, count).map((manager) => ({
            id: String(manager.userId),
            name: String(manager.name || 'Manager'),
            points: Number(manager.weeklyPoints),
            stars: 0,
            weeklyPoints: Number(manager.weeklyPoints),
            managerRank: Number(manager.managerRank),
            active: true,
        }));
    }

    function setCommunityUser(userId, gameweek = state.leaderboardGameweek) {
        state.communityUserId = userId;
        void loadManagerLineup(userId, gameweek);
    }

    async function postChat(text) {
        const trimmed = String(text || '').trim();
        if (!trimmed) return false;
        state.forumError = '';
        try {
            const response = await authenticatedRequest('/forum/posts', {
                method: 'POST',
                body: JSON.stringify({ room: state.forumRoom, text: trimmed }),
            });
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(payload.error || `forum_post_${response.status}`);
            if (!payload.post?.id) throw new Error('forum_post_response_invalid');
            state.chat = [...state.chat.filter((entry) => entry.id !== payload.post.id), payload.post];
            void loadAuthenticatedEngagement(state);
        } catch (error) {
            state.forumError = error instanceof Error ? error.message : String(error);
            emit();
            return false;
        }
        emit();
        return true;
    }

    async function replyToPost(postId, text, replyToId) {
        const trimmed = String(text || '').trim();
        if (!trimmed) return false;
        state.forumError = '';
        try {
            const response = await authenticatedRequest(`/forum/posts/${encodeURIComponent(postId)}/replies`, {
                method: 'POST',
                body: JSON.stringify({
                    text: trimmed,
                    ...(replyToId ? { replyToId } : {}),
                }),
            });
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(payload.error || `forum_reply_${response.status}`);
            if (!payload.reply?.id) throw new Error('forum_reply_response_invalid');
            state.forumReplies[postId] = [...(state.forumReplies[postId] || []), payload.reply];
            state.chat = state.chat.map((post) => post.id === postId
                ? { ...post, replyCount: (Number(post.replyCount) || 0) + 1 }
                : post);
            state.forumExpandedPostIds.add(postId);
            void loadAuthenticatedEngagement(state);
        } catch (error) {
            state.forumError = error instanceof Error ? error.message : String(error);
            emit();
            return false;
        }
        emit();
        return true;
    }

    async function refreshChallenges() {
        state.challengeError = '';
        state.challengeStandingsError = '';
        state.challengeStandings = { weekly: null, monthly: null };
        try {
            const response = await authenticatedRequest('/fantasy/challenges');
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(payload.error || `challenges_${response.status}`);
            state.challengeRequests = {
                incoming: Array.isArray(payload.incoming) ? payload.incoming : [],
                outgoing: Array.isArray(payload.outgoing) ? payload.outgoing : [],
            };
        } catch (error) {
            state.challengeError = error instanceof Error ? error.message : String(error);
        }
        try {
            const response = await authenticatedRequest('/fantasy/competitions/standings');
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(payload.error || `competition_standings_${response.status}`);
            if (!payload.weekly || !payload.monthly
                || !Array.isArray(payload.weekly.rankings)
                || !Array.isArray(payload.monthly.rankings)) {
                throw new Error('competition_standings_response_invalid');
            }
            state.challengeStandings = {
                weekly: payload.weekly,
                monthly: payload.monthly,
            };
        } catch (error) {
            state.challengeStandingsError = error instanceof Error ? error.message : String(error);
        }
        try {
            const response = await authenticatedRequest('/fantasy/wagers');
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(payload.error || `wagers_${response.status}`);
            if (!Array.isArray(payload.myWagers) || !Array.isArray(payload.incoming)) {
                throw new Error('wagers_response_invalid');
            }
            state.wagers = {
                weeklyPool: payload.weeklyPool || null,
                monthlyPool: payload.monthlyPool || null,
                myWagers: payload.myWagers,
                incoming: payload.incoming,
            };
        } catch (error) {
            state.wagerError = error instanceof Error ? error.message : String(error);
            state.wagers = { weeklyPool: null, monthlyPool: null, myWagers: [], incoming: [] };
        }
        emit();
    }

    async function submitWagerRequest(path, body, successMessage) {
        if (!state.authenticated || state.wagerBusy) return false;
        state.wagerBusy = true;
        state.wagerError = '';
        state.wagerMessage = '';
        emit();
        try {
            const response = await authenticatedRequest(path, {
                method: 'POST',
                body: JSON.stringify(body),
            });
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(payload.error || `wager_${response.status}`);
            state.wagerMessage = successMessage;
            await loadWallet(state);
            await refreshChallenges();
            return true;
        } catch (error) {
            const code = error instanceof Error ? error.message : String(error);
            state.wagerError = {
                insufficient_coin_balance: 'Your coin balance does not cover that stake.',
                insufficient_available_earnings: 'Your available earnings do not cover the remaining stake.',
                wallet_not_found: 'No wallet is linked to this signed-in account.',
                wager_stake_mismatch: 'This pool already has a different fixed stake; match the listed amount.',
                wager_period_locked: 'Entry is closed because the official period has started.',
                wager_lineup_not_confirmed: 'Confirm a valid starting lineup before entering this wager.',
                wager_already_resolved: 'This wager has already been answered.',
            }[code] || code;
            return false;
        } finally {
            state.wagerBusy = false;
            emit();
        }
    }

    async function joinWagerPool(period, stakeMinor) {
        if (!['weekly', 'monthly'].includes(period)
            || !Number.isSafeInteger(stakeMinor) || stakeMinor <= 0) {
            state.wagerError = 'Enter a positive whole-number coin-equivalent stake.';
            state.wagerMessage = '';
            emit();
            return false;
        }
        return submitWagerRequest(
            `/fantasy/wagers/pools/${period}/join`,
            { stakeMinor },
            'Your stake is reserved in escrow for this pool.',
        );
    }

    async function createHeadToHeadWager(opponentId, stakeMinor) {
        const targetId = String(opponentId || '').trim();
        if (!targetId || targetId.length > 128
            || !Number.isSafeInteger(stakeMinor) || stakeMinor <= 0) {
            state.wagerError = 'Enter a manager ID and a positive whole-number stake.';
            state.wagerMessage = '';
            emit();
            return false;
        }
        if (!state.wagerCreateKey) state.wagerCreateKey = crypto.randomUUID();
        const created = await submitWagerRequest(
            '/fantasy/wagers/head-to-head',
            { opponentId: targetId, stakeMinor, idempotencyKey: state.wagerCreateKey },
            'Challenge sent; your stake is reserved until it is accepted or declined.',
        );
        if (created) state.wagerCreateKey = '';
        return created;
    }

    async function respondToWager(wagerId, decision) {
        if (!wagerId || !['accepted', 'declined'].includes(decision)) return false;
        return submitWagerRequest(
            `/fantasy/wagers/${encodeURIComponent(wagerId)}/respond`,
            { decision },
            decision === 'accepted'
                ? 'Wager accepted; both stakes are now escrowed.'
                : 'Wager declined; the challenger’s reserved stake has been returned.',
        );
    }

    async function cancelWager(wagerId) {
        if (!wagerId) return false;
        return submitWagerRequest(
            `/fantasy/wagers/${encodeURIComponent(wagerId)}/cancel`,
            {},
            'Wager cancelled; reserved stakes have been returned.',
        );
    }

    async function createChallenge(opponentId, sourcePostId) {
        if (!opponentId) return;
        state.challengeError = '';
        try {
            const response = await authenticatedRequest('/fantasy/challenges', {
                method: 'POST',
                body: JSON.stringify({ opponentId, ...(sourcePostId ? { sourcePostId } : {}) }),
            });
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(payload.error || `challenge_${response.status}`);
            state.communityUserId = opponentId;
            void loadAuthenticatedEngagement(state);
            await refreshChallenges();
        } catch (error) {
            state.challengeError = error instanceof Error ? error.message : String(error);
            emit();
        }
    }

    async function respondToChallenge(challengeId, decision) {
        state.challengeError = '';
        try {
            const response = await authenticatedRequest(`/fantasy/challenges/${encodeURIComponent(challengeId)}/respond`, {
                method: 'POST',
                body: JSON.stringify({ decision }),
            });
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(payload.error || `challenge_response_${response.status}`);
            void loadAuthenticatedEngagement(state);
            await refreshChallenges();
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            state.challengeError = {
                challenger_lineup_not_confirmed: 'The challenger must confirm a valid starting lineup before this challenge can be accepted.',
                target_lineup_not_confirmed: 'Confirm a valid starting lineup before accepting this challenge.',
            }[message] || message;
            emit();
        }
    }

    function clearChat() {
        state.chat = [];
        saveChat();
        appendSystem('Forum stream cleared.');
        emit();
    }

    function answerArcadeQuestion(questionId, choiceId) {
        const question = ARCADE_QUESTIONS.find((entry) => entry.id === questionId);
        if (!question) return;

        const choice = question.choices.find((entry) => entry.id === choiceId);
        if (!choice) return;

        const correct = Boolean(choice.correct);
        const previous = state.arcade.answers[questionId];
        if (previous) {
            return;
        }

        state.arcade.answers[questionId] = {
            choiceId,
            correct,
            answeredAt: new Date().toISOString(),
        };
        state.arcade.round = Math.min(ARCADE_QUESTIONS.length, Object.keys(state.arcade.answers).length + 1);
        if (correct) {
            state.arcade.score += choice.points;
            state.arcade.streak += 1;
            awardAccountProgress(4, 1.2);
        } else {
            state.arcade.streak = 0;
            awardAccountProgress(1, 0.15);
        }
        saveArcade();
        appendSystem(correct ? `Arcade round won: ${question.prompt}` : `Arcade miss: ${question.prompt}`);
        emit();
    }

    function resetArcade() {
        state.arcade = normalizeArcade(DEFAULT_ARCADE);
        saveArcade();
        appendSystem('Arcade run reset.');
        emit();
    }

    function appendSystem(text) {
        state.chat.push({
            role: 'system',
            room: state.forumRoom,
            text,
            time: new Date().toISOString(),
        });
        state.chat = state.chat.slice(-80);
        saveChat();
    }

    async function sendArcadeRound() {
        // Convenience action for route buttons.
        emit();
    }

    function updateProfile(field, value) {
        if (!['displayName', 'bio'].includes(field)) return;
        state.account[field] = String(value || '').slice(0, field === 'bio' ? 180 : 48);
        state.profileSaved = false;
        saveAccount();
    }

    async function saveProfile(profile) {
        const normalized = {
            displayName: String(profile.displayName || '').trim().slice(0, 48),
            bio: String(profile.bio || '').trim().slice(0, 180),
            payoutAddress: String(profile.payoutAddress || '').trim(),
            payoutNetwork: String(profile.payoutNetwork || ''),
        };
        state.account = { ...state.account, ...normalized };
        state.profileError = '';
        state.profileSaved = false;
        state.profileSaving = true;
        emit();
        try {
            const response = await authenticatedRequest('/fantasy/me/profile', {
                method: 'PUT',
                body: JSON.stringify(normalized),
            });
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(payload.error || `fantasy_profile_${response.status}`);
            state.account = normalizeAccount(payload.profile || normalized);
            state.profileSaved = true;
            saveAccount();
            return true;
        } catch (error) {
            state.profileError = error instanceof Error ? error.message : String(error);
            return false;
        } finally {
            state.profileSaving = false;
            emit();
        }
    }

    async function convertFundedCoins() {
        if (!state.authenticated || state.walletConverting) return false;
        const coinsToConvert = Number(state.wallet.fundedCoins ?? 0);
        const minimum = Number(state.wallet.conversionPreview?.minimumWithdrawalCredits ?? 300);
        if (!Number.isSafeInteger(coinsToConvert) || coinsToConvert < minimum) {
            state.walletConversionError = `At least ${minimum} funded credits are required to convert.`;
            state.walletConversionMessage = '';
            emit();
            return false;
        }

        state.walletConverting = true;
        state.walletConversionError = '';
        state.walletConversionMessage = '';
        emit();
        try {
            const response = await authenticatedRequest('/fantasy/me/convert-coins', {
                method: 'POST',
                body: JSON.stringify({
                    coinsToConvert,
                    idempotencyKey: globalThis.crypto.randomUUID(),
                }),
            });
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(payload.error || `coin_conversion_${response.status}`);
            const walletResponse = await authenticatedRequest('/fantasy/me/wallet');
            const walletPayload = await walletResponse.json().catch(() => ({}));
            if (!walletResponse.ok) throw new Error(walletPayload.error || `wallet_${walletResponse.status}`);
            state.walletExists = walletPayload.exists === true;
            state.accountIdentity = walletPayload.identity && typeof walletPayload.identity === 'object'
                ? walletPayload.identity
                : null;
            state.wallet = normalizeWallet(walletPayload.wallet || DEFAULT_WALLET);
            state.walletLedgerEntries = Array.isArray(walletPayload.ledgerEntries)
                ? walletPayload.ledgerEntries
                : [];
            state.walletConversionMessage = `${payload.conversion.amountMinor} cents were converted to available earnings.`;
            return true;
        } catch (error) {
            state.walletConversionError = error instanceof Error ? error.message : String(error);
            return false;
        } finally {
            state.walletConverting = false;
            emit();
        }
    }

    async function requestWithdrawal(amountMinor) {
        if (!state.authenticated || state.withdrawalRequesting) return false;
        if (!Number.isSafeInteger(amountMinor) || amountMinor < 300) {
            state.withdrawalError = 'Withdrawals require at least $3.00.';
            state.withdrawalMessage = '';
            emit();
            return false;
        }
        const withdrawalCapacityMinor = Number.isSafeInteger(Number(state.wallet.withdrawalCapacityMinor))
            ? Number(state.wallet.withdrawalCapacityMinor)
            : Number(state.wallet.availableEarningsMinor || 0);
        if (amountMinor > withdrawalCapacityMinor) {
            state.withdrawalError = 'The requested amount exceeds available earnings and coin balance.';
            state.withdrawalMessage = '';
            emit();
            return false;
        }
        if (state.account.payoutNetwork !== 'bnb-smart-chain-bep20-usdt'
            || !/^0x[a-fA-F0-9]{40}$/.test(state.account.payoutAddress)) {
            state.withdrawalError = 'Save a valid BNB Smart Chain BEP-20 address in your profile first.';
            state.withdrawalMessage = '';
            emit();
            return false;
        }
        if (state.withdrawalIdempotencyKey && state.withdrawalIdempotencyAmountMinor !== amountMinor) {
            state.withdrawalError = 'Retry the previous withdrawal amount before starting another request.';
            state.withdrawalMessage = '';
            emit();
            return false;
        }
        if (!state.withdrawalIdempotencyKey) {
            state.withdrawalIdempotencyKey = globalThis.crypto.randomUUID();
            state.withdrawalIdempotencyAmountMinor = amountMinor;
            localStorage.setItem(`firestorm.withdrawalRetry.${state.currentUserId}`, JSON.stringify({
                idempotencyKey: state.withdrawalIdempotencyKey,
                amountMinor,
            }));
        }

        state.withdrawalRequesting = true;
        state.withdrawalError = '';
        state.withdrawalMessage = '';
        emit();
        try {
            const response = await authenticatedRequest('/withdrawals/request', {
                method: 'POST',
                body: JSON.stringify({
                    amountMinor,
                    idempotencyKey: state.withdrawalIdempotencyKey,
                }),
            });
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) {
                if ([
                    'invalid_withdrawal_request',
                    'withdrawal_minimum_not_met',
                    'insufficient_available_earnings',
                    'saved_bsc_payout_address_required',
                    'withdrawal_ledger_unavailable',
                    'withdrawal_currency_unsupported',
                    'wallet_state_mismatch',
                ].includes(payload.error)) {
                    localStorage.removeItem(`firestorm.withdrawalRetry.${state.currentUserId}`);
                    state.withdrawalIdempotencyKey = '';
                    state.withdrawalIdempotencyAmountMinor = null;
                }
                throw new Error(payload.error || `withdrawal_${response.status}`);
            }
            localStorage.removeItem(`firestorm.withdrawalRetry.${state.currentUserId}`);
            state.withdrawalIdempotencyKey = '';
            state.withdrawalIdempotencyAmountMinor = null;
            const requestStatus = String(payload.request?.status || 'REQUESTED');
            state.withdrawalMessage = requestStatus === 'REQUESTED'
                ? 'Withdrawal request recorded and awaiting authorized review.'
                : `Withdrawal request status: ${requestStatus.replaceAll('_', ' ')}.`;
            await loadAuthenticatedWallet(state);
            await loadAuthenticatedWithdrawals(state);
            return true;
        } catch (error) {
            state.withdrawalError = error instanceof Error ? error.message : String(error);
            return false;
        } finally {
            state.withdrawalRequesting = false;
            emit();
        }
    }

    function getTopPlayers(count = 10) {
        return [...state.players]
            .sort((a, b) => {
                const ovrDelta = b.stats.ovr - a.stats.ovr;
                if (ovrDelta !== 0) return ovrDelta;
                return b.stats.shotProgress - a.stats.shotProgress;
            })
            .slice(0, count);
    }

    function getRouteDescriptor(route) {
        const map = {
            arena: {
                title: 'Goal Diggers Fantasy',
                eyebrow: 'Fantasy selector',
                description: 'Drafts, community, challenges, and profile in one fantasy board.',
            },
            fantasy: {
                title: 'Goal Diggers Fantasy',
                eyebrow: 'Goal Diggers Fantasy',
                description: 'Draft, community, head-to-head, leaderboard, and personal profile in one fantasy selector.',
            },
            challenge: {
                title: 'Head to Head',
                eyebrow: 'Goal Diggers Fantasy',
                description: 'Direct fantasy matchups, kept separate from the community shout stream.',
            },
            draft: {
                title: 'Draft Room',
                eyebrow: 'Fantasy Command',
                description: 'FIFA-style player cards, the live table, and growth radar in one focused draft flow.',
            },
            lineup: {
                title: 'Formation & Team Selection',
                eyebrow: 'Matchday setup',
                description: 'Set your shape, starting XI, and captain for the gameweek.',
            },
            trust: {
                title: 'Trust Center',
                eyebrow: 'Account & Wallet',
                description: 'Manage your account profile and preferences.',
            },
            community: {
                title: 'Forums',
                eyebrow: 'The Forum',
                description: 'Public match threads, manager posts, replies, and challenges.',
            },
            leaderboard: {
                title: 'Leaderboard',
                eyebrow: 'The Table',
                description: 'Real-time standings, user progression, and performance tiers.',
            },
            history: {
                title: 'FPL History',
                eyebrow: 'Official Archive',
                description: 'Browse official player points from completed gameweeks.',
            },
            forum: {
                title: 'Forum',
                eyebrow: 'The Forum',
                description: 'One room for every manager: the Banter Ground.',
            },
            nexus: {
                title: 'The Nexus',
                eyebrow: 'Challenge & Fantasy',
                description: 'Build your squad, challenge managers, and track your growth.',
            },
            profile: {
                title: 'User Profile',
                eyebrow: 'Private Profile',
                description: 'Manage your personal profile and account settings.',
            },
            arcade: {
                title: 'The Arcade',
                eyebrow: 'Gamified Box',
                description: 'Quizzes, quick challenges, and your activity score.',
            },
        };
        return map[route] || map.draft;
    }

    function awardAccountProgress(xp, trust) {
        state.account.xp += xp;
        state.account.trustScore = clamp(state.account.trustScore + trust, 0, 100);
        syncAccountLevel();
        saveAccount();
    }

    function touchAccount() {
        state.account.lastActiveAt = new Date().toISOString();
        syncAccountLevel();
        saveAccount();
    }

    function syncAccountLevel() {
        state.account.level = Math.max(1, Math.floor(state.account.xp / 100) + 1);
    }

    function saveSelection() {
        localStorage.setItem(LS_KEYS.selectedIds, JSON.stringify(Array.from(state.selectedIds)));
        persistGuestSquad();
    }

    function saveStartingIds() {
        localStorage.setItem(LS_KEYS.startingIds, JSON.stringify(state.startingIds));
        persistGuestSquad();
    }

    function saveChat() {
        localStorage.setItem(LS_KEYS.chat, JSON.stringify(state.chat));
    }

    function saveArcade() {
        if (state.authenticated) {
            void persistAuthenticatedProgress();
            return;
        }
        localStorage.setItem(LS_KEYS.arcade, JSON.stringify(state.arcade));
    }

    function saveAccount() {
        if (state.authenticated) {
            void persistAuthenticatedProgress();
            return;
        }
        const { payoutAddress, payoutNetwork, ...localAccount } = state.account;
        localStorage.setItem(LS_KEYS.account, JSON.stringify(localAccount));
    }

    function persistAuthenticatedProgress() {
        if (!state.authenticated || !state.progressionLoaded) return Promise.resolve();
        const progress = {
            xp: state.account.xp,
            trustScore: state.account.trustScore,
            arcade: JSON.parse(JSON.stringify(state.arcade)),
        };
        progressionSaveQueue = progressionSaveQueue.then(async () => {
            const response = await authenticatedRequest('/fantasy/me/progression', {
                method: 'PUT',
                body: JSON.stringify(progress),
            });
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(payload.error || `fantasy_progression_save_${response.status}`);
            }
            const saved = payload.progress;
            if (state.account.xp === progress.xp) {
                state.account.xp = Math.max(state.account.xp, Number(saved?.xp) || 0);
                state.account.level = Math.floor(state.account.xp / 100) + 1;
            }
            if (state.account.trustScore === progress.trustScore) {
                state.account.trustScore = Math.max(state.account.trustScore, Number(saved?.trustScore) || 0);
            }
            if (JSON.stringify(state.arcade) === JSON.stringify(progress.arcade)) {
                state.arcade = normalizeArcade(saved?.arcade);
            }
            state.progressionError = '';
            emit();
        }).catch((error) => {
            state.progressionError = error instanceof Error ? error.message : String(error);
            console.error('Fantasy account progression could not be saved:', error);
            emit();
        });
        return progressionSaveQueue;
    }

    function saveWallet() {
        localStorage.setItem(LS_KEYS.wallet, JSON.stringify(state.wallet));
    }

    function saveGame() {
        localStorage.setItem(LS_KEYS.game, JSON.stringify(state.game));
        persistGuestSquad();
    }

    function persistGuestSquad() {
        if (state.authenticated) return;
        localStorage.setItem(LS_KEYS.guestSquad, JSON.stringify({
            playerIds: Array.from(state.selectedIds),
            startingPlayerIds: state.startingIds,
            game: state.game,
            rosterLock: state.rosterLock,
            gameweekPick: state.gameweekPick,
            autoPickUsed: state.autoPickUsed,
        }));
    }

    async function refreshWallet() {
        await loadAuthenticatedWallet(state);
        emit();
    }

    return {
        state,
        onChange,
        refresh,
        refreshWallet,
        clearAccountSquad,
        getActivePlayer,
        getSelectedPlayers,
        getFilteredPlayers,
        getBudgetRemaining,
        getSquadBudget: () => SQUAD_BUDGET,
        getAvailableYieldUnits,
        getPendingYieldUnits,
        getClaimedYieldUnits,
        getAverageOvr,
        getProgressionPercent,
        getProgressionLabel,
        getStartingPlayers,
        canConfirmLineup,
        isGameweekLocked,
        canLockSeasonRoster,
        toggleStartingPlayer,
        getLineupConfirmation,
        getCommunityLeaderboard,
        refreshForum,
        refreshLeaderboard,
        refreshHistory,
        selectHistoryGameweek,
        loadForumReplies,
        replyToPost,
        refreshChallenges,
        joinWagerPool,
        createHeadToHeadWager,
        respondToWager,
        cancelWager,
        convertFundedCoins,
        requestWithdrawal,
        createChallenge,
        respondToChallenge,
        togglePlayer,
        autoPickSquad,
        lockSeasonRoster,
        beginTransfer,
        cancelTransfer,
        completeTransfer,
        clearBoard,
        confirmLineup,
        setFilter,
        setQuery,
        setActivePlayer,
        setForumRoom,
        setFormation,
        setCaptain,
        setCommunityUser,
        postChat,
        clearChat,
        answerArcadeQuestion,
        resetArcade,
        sendArcadeRound,
        updateProfile,
        saveProfile,
        getTopPlayers,
        getRouteDescriptor,
        ARCADE_QUESTIONS,
        renderPlayerCard,
        renderRadarPanel,
        renderPitchBoard,
        renderSquadTable,
        renderStatBar,
        renderBadge,
    };
}

async function loadRosterFromServer() {
    const response = await fetchWithTransientRetry(`${API_BASE}/fantasy/players`);
    if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.error || `player feed ${response.status}`);
    }
    const payload = await response.json();
    const players = Array.isArray(payload.players) ? payload.players : [];
    if (!players.length) throw new Error('empty SQL player registry');
    return players
        .map(normalizeBackendPlayer)
        .sort((a, b) => {
            const ovrDelta = b.stats.ovr - a.stats.ovr;
            if (ovrDelta !== 0) return ovrDelta;
            return (b.stats.selectedByPercent - a.stats.selectedByPercent) || (POSITION_ORDER[a.position] - POSITION_ORDER[b.position]);
        });
}

async function authenticatedRequest(path, options = {}) {
    const token = await getFantasyIdToken();
    if (!token) {
        return new Response(JSON.stringify({ success: false, error: 'auth_required' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
        });
    }

    return fetch(`${API_BASE}${path}`, {
        ...options,
        headers: {
            ...(options.headers || {}),
            Authorization: 'Bearer ' + token,
            'Content-Type': 'application/json',
        },
    });
}

async function loadAuthenticatedSquad(state, getSelectedPlayers, isCurrentRefresh = () => true) {
    const user = await getFantasyUser();
    if (!user) {
        if (!isCurrentRefresh()) return;
        const guestSquad = restoreGuestSquadState(
            loadJson(LS_KEYS.guestSquad, null),
            state.players,
            state.guestId,
        );
        if (guestSquad) Object.assign(state, guestSquad);
        return;
    }

    const response = await authenticatedRequest('/fantasy/me/squad');
    if (!isCurrentRefresh()) return;
    if (!response.ok) {
        throw new Error(`squad ${response.status}`);
    }

    const payload = await response.json();
    if (!isCurrentRefresh()) return;
    state.gameweekPick = payload.gameweekPick || null;
    state.gameweekWindow = payload.gameweekWindow || null;
    state.gameweekName = String(payload.gameweekName || '');
    scheduleGameweekDeadline(state.gameweekWindow?.deadline);
    state.rosterLock = payload.rosterLock || null;
    if (state.gameweekPick) {
        state.game.formation = state.gameweekPick.formation;
        state.game.captainId = state.gameweekPick.captainId;
        saveGame();
    } else {
        state.game.formation = '3-4-3';
        state.game.captainId = null;
        state.startingIds = normalizeStartingIds(getSelectedPlayers(), state.game.formation);
        saveStartingIds();
        saveGame();
    }
    const ids = Array.isArray(payload.squad)
        ? payload.squad.map((player) => String(player.playerId || player.id)).filter(Boolean)
        : [];
    state.selectedIds = new Set(ids);
    state.startingIds = normalizeStartingIds(
        getSelectedPlayers(),
        state.game.formation,
        state.gameweekPick?.startingPlayerIds || state.startingIds,
    );
    state.selectedIds.forEach((id) => {
        const player = state.players.find((candidate) => candidate.id === id);
        if (player) {
            player.draftedBy = user.uid;
            player.status = 'drafted';
        }
    });
    localStorage.setItem(LS_KEYS.selectedIds, JSON.stringify([...state.selectedIds]));
    localStorage.setItem(LS_KEYS.startingIds, JSON.stringify(state.startingIds));
}

function normalizeBackendPlayer(player) {
    const id = String(player.id || player.player_id || '');
    if (!/^player_\d+$/.test(id)) {
        throw new Error('invalid SQL player registry record');
    }
    return normalizePlayer({
        id,
        name: String(player.name || 'Unnamed Player'),
        team: String(player.team || 'UNK'),
        position: normalizePosition(player.position),
        price: Number(player.price ?? 0),
        form: Number(player.form ?? 0),
        pointsPerGame: Number(player.pointsPerGame ?? player.points ?? 0),
        totalPoints: Number(player.totalPoints ?? player.points ?? 0),
        selectedByPercent: Number(player.selectedByPercent ?? 0),
        chanceOfPlayingNext: player.chanceOfPlayingNext ?? 88,
        status: String(player.status || 'AVAILABLE'),
        draftedBy: player.draftedBy ?? null,
        draftedAt: player.draftedAt ?? null,
    });
}

function normalizePosition(position) {
    const raw = String(position || 'MID').toUpperCase();
    if (raw === 'FWD') return 'FW';
    if (raw === 'GOALKEEPER') return 'GK';
    return raw;
}

function normalizeAccount(value) {
    const xp = Math.max(0, Number(value.xp ?? DEFAULT_ACCOUNT.xp));
    const savedDisplayName = String(value.displayName || DEFAULT_ACCOUNT.displayName);
    return {
        displayName: savedDisplayName === 'Guest agent' ? DEFAULT_ACCOUNT.displayName : savedDisplayName,
        bio: String(value.bio || DEFAULT_ACCOUNT.bio),
        payoutAddress: String(value.payoutAddress || ''),
        payoutNetwork: String(value.payoutNetwork || ''),
        trustScore: clamp(Number(value.trustScore ?? DEFAULT_ACCOUNT.trustScore), 0, 100),
        xp,
        level: Math.max(1, Number(value.level ?? Math.floor(xp / 100) + 1)),
        accountLock: String(value.accountLock || DEFAULT_ACCOUNT.accountLock),
        createdAt: String(value.createdAt || DEFAULT_ACCOUNT.createdAt),
        lastActiveAt: String(value.lastActiveAt || DEFAULT_ACCOUNT.lastActiveAt),
    };
}

function normalizeWallet(value) {
    const existing = value && typeof value === 'object' ? value : {};
    const normalizeUnits = (amount) => {
        const units = Number(amount);
        return Number.isSafeInteger(units) && units > 0 ? units : 0;
    };
    return {
        ...existing,
        coins: Number.isSafeInteger(Number(existing.coins)) && Number(existing.coins) >= 0
            ? Number(existing.coins)
            : 0,
        fundedCoins: Number.isSafeInteger(Number(existing.fundedCoins)) && Number(existing.fundedCoins) >= 0
            ? Number(existing.fundedCoins)
            : 0,
        availableEarningsMinor: Number.isSafeInteger(Number(existing.availableEarningsMinor))
            && Number(existing.availableEarningsMinor) >= 0
            ? Number(existing.availableEarningsMinor)
            : 0,
        availableYieldUnits: normalizeUnits(existing.availableYieldUnits),
        pendingYieldUnits: normalizeUnits(existing.pendingYieldUnits),
        claimedYieldUnits: normalizeUnits(existing.claimedYieldUnits),
        skipMode: Boolean(existing.skipMode ?? DEFAULT_WALLET.skipMode),
    };
}

async function loadAuthenticatedProfile(state, isCurrentRefresh = () => true) {
    state.profileError = '';
    try {
        const response = await authenticatedRequest('/fantasy/me/profile');
        const payload = await response.json().catch(() => ({}));
        if (!isCurrentRefresh()) return;
        if (!response.ok) throw new Error(payload.error || `fantasy_profile_${response.status}`);
        if (payload.profile && typeof payload.profile === 'object') {
            state.account = normalizeAccount({ ...state.account, ...payload.profile });
        }
    } catch (error) {
        if (isCurrentRefresh()) {
            state.profileError = error instanceof Error ? error.message : String(error);
        }
    }
}

async function loadAuthenticatedProgress(state, isCurrentRefresh = () => true) {
    state.progressionError = '';
    const guestProgress = {
        xp: Math.max(0, Number(state.account.xp) || 0),
        trustScore: clamp(Number(state.account.trustScore ?? DEFAULT_ACCOUNT.trustScore), 0, 100),
        arcade: normalizeArcade(state.arcade),
    };
    const hasGuestProgress = guestProgress.xp > 0
        || guestProgress.trustScore > DEFAULT_ACCOUNT.trustScore
        || guestProgress.arcade.score > 0
        || guestProgress.arcade.streak > 0
        || Object.keys(guestProgress.arcade.answers).length > 0;
    const userId = state.currentUserId;
    const migrationKey = userId ? `firestorm.progressImported.${userId}.${state.guestId}` : '';

    try {
        if (userId && hasGuestProgress && !localStorage.getItem(migrationKey)) {
            const shouldImport = window.confirm(
                `This browser has ${guestProgress.xp} XP and local Arcade progress. Import it into this signed-in account? Existing account progress will be preserved.`,
            );
            if (!isCurrentRefresh()) return;
            if (shouldImport) {
                const importResponse = await authenticatedRequest('/fantasy/me/progression/import', {
                    method: 'POST',
                    body: JSON.stringify({ guestId: state.guestId, progress: guestProgress }),
                });
                const importPayload = await importResponse.json().catch(() => ({}));
                if (!importResponse.ok) {
                    throw new Error(importPayload.error || `progress_import_${importResponse.status}`);
                }
            }
            localStorage.setItem(migrationKey, shouldImport ? 'imported' : 'declined');
        }

        const response = await authenticatedRequest('/fantasy/me/progression');
        const payload = await response.json().catch(() => ({}));
        if (!isCurrentRefresh()) return;
        if (!response.ok) throw new Error(payload.error || `fantasy_progression_${response.status}`);
        applyAuthenticatedProgress(state, payload.progress);
        state.progressionLoaded = true;
    } catch (error) {
        if (!isCurrentRefresh()) return;
        state.progressionError = error instanceof Error ? error.message : String(error);
        console.error('Fantasy account progression could not be loaded:', error);
    }
}

function applyAuthenticatedProgress(state, progress) {
    if (!progress || typeof progress !== 'object') {
        throw new Error('The account progression response is invalid.');
    }
    const xp = Math.max(0, Number(progress.xp) || 0);
    state.account = normalizeAccount({
        ...state.account,
        xp,
        trustScore: progress.trustScore,
        level: Math.floor(xp / 100) + 1,
    });
    state.arcade = normalizeArcade(progress.arcade);
}

async function loadAuthenticatedWallet(state, isCurrentRefresh = () => true) {
    const user = await getFantasyUser();
    if (!user) return;

    if (!isCurrentRefresh()) return;
    state.wallet = normalizeWallet(DEFAULT_WALLET);
    state.walletLedgerEntries = [];
    state.walletExists = false;
    state.accountIdentity = null;
    state.walletError = '';
    try {
        const response = await authenticatedRequest('/fantasy/me/wallet');
        const payload = await response.json().catch(() => ({}));
        if (!isCurrentRefresh()) return;
        if (!response.ok) throw new Error(payload.error || `wallet_${response.status}`);
        state.walletExists = payload.exists === true;
        state.accountIdentity = payload.identity && typeof payload.identity === 'object'
            ? payload.identity
            : null;
        state.wallet = normalizeWallet(payload.wallet || DEFAULT_WALLET);
        state.walletLedgerEntries = Array.isArray(payload.ledgerEntries)
            ? payload.ledgerEntries
            : [];
    } catch (error) {
        if (isCurrentRefresh()) {
            state.walletError = error instanceof Error ? error.message : String(error);
        }
    }
}

async function loadAuthenticatedEngagement(state, isCurrentRefresh = () => true) {
    const user = await getFantasyUser();
    if (!user) {
        if (isCurrentRefresh()) {
            state.engagementActivity = null;
            state.engagementError = '';
        }
        return;
    }

    try {
        const response = await authenticatedRequest('/fantasy/me/engagement');
        const payload = await response.json().catch(() => ({}));
        if (!isCurrentRefresh()) return;
        if (!response.ok) throw new Error(payload.error || `engagement_${response.status}`);
        const activity = payload.activity;
        if (!activity
            || !Number.isSafeInteger(activity.totalEvents)
            || activity.totalEvents < 0
            || !Number.isSafeInteger(activity.eventsThisMonth)
            || activity.eventsThisMonth < 0) {
            throw new Error('engagement_response_invalid');
        }
        state.engagementActivity = activity;
        state.engagementError = '';
    } catch (error) {
        if (isCurrentRefresh()) {
            state.engagementError = error instanceof Error ? error.message : String(error);
        }
    }
    if (isCurrentRefresh()) emit();
}

async function loadAuthenticatedWithdrawals(state, isCurrentRefresh = () => true) {
    const user = await getFantasyUser();
    if (!user) {
        if (isCurrentRefresh()) state.withdrawalRequests = [];
        return;
    }

    try {
        const response = await authenticatedRequest('/withdrawals/me');
        const payload = await response.json().catch(() => ({}));
        if (!isCurrentRefresh()) return;
        if (!response.ok) throw new Error(payload.error || `withdrawals_${response.status}`);
        state.withdrawalRequests = Array.isArray(payload.requests) ? payload.requests : [];
        state.withdrawalError = '';
        if (state.withdrawalRequests.some((request) => request.status === 'CONFIRMED')) {
            await loadAuthenticatedWallet(state, isCurrentRefresh);
        }
    } catch (error) {
        if (isCurrentRefresh()) {
            state.withdrawalError = error instanceof Error ? error.message : String(error);
        }
    }
}

function normalizeForumRoom() {
    return 'banter-ground';
}

function migrateChatRooms(entries) {
    return Array.isArray(entries)
        ? entries.filter((entry) => ['global', 'banter-ground'].includes(entry?.room)).map((entry) => ({
            ...entry,
            room: entry?.room === 'global' ? 'banter-ground' : normalizeForumRoom(entry?.room),
        }))
        : [];
}

function normalizePlayer(player) {
    const stats = deriveStats(player);
    return {
        ...player,
        id: String(player.id),
        position: String(player.position || 'MID').toUpperCase(),
        team: String(player.team || 'UNK'),
        stats,
    };
}

function deriveStats(player) {
    const position = String(player.position || 'MID').toUpperCase();
    const form = Number(player.form ?? 0);
    const pointsPerGame = Number(player.pointsPerGame ?? 0);
    const totalPoints = Number(player.totalPoints ?? 0);
    const selectedByPercent = Number(player.selectedByPercent ?? 0);
    const price = Number(player.price ?? 0);
    const chance = player.chanceOfPlayingNext == null ? 88 : Number(player.chanceOfPlayingNext);
    const positionBoost = { GK: -2, DEF: 5, MID: 9, FW: 11 }[position] || 0;

    const ovr = clamp(Math.round(34 + pointsPerGame * 8.2 + form * 5.2 + totalPoints / 40 + selectedByPercent / 5 + price * 2.2 + positionBoost), 45, 99);
    const pace = clamp(Math.round(ovr * 0.43 + (position === 'FW' ? 18 : position === 'MID' ? 14 : 6)), 20, 99);
    const agility = clamp(Math.round(ovr * 0.46 + form * 4 + (position === 'MID' ? 12 : 5)), 20, 99);
    const shooting = clamp(Math.round(ovr * 0.39 + pointsPerGame * 11.5 + (position === 'FW' ? 18 : position === 'MID' ? 10 : 0)), 20, 99);
    const durability = clamp(Math.round(chance * 0.6 + totalPoints / 18 + (position === 'DEF' ? 12 : 0)), 20, 99);
    const tactical = clamp(Math.round(ovr * 0.5 + (position === 'DEF' ? 16 : position === 'MID' ? 10 : 5)), 20, 99);
    const progression = clamp(Math.round((ovr + form * 9 + pointsPerGame * 7) / 3), 30, 99);
    const accuracy = clamp(Math.round((shooting + pointsPerGame * 8 + form * 3) / 2), 20, 99);
    const shotProgress = clamp(Math.round((progression + accuracy) / 2), 20, 99);
    const tier = ovr >= 92 ? 'Tier V' : ovr >= 86 ? 'Tier IV' : ovr >= 78 ? 'Tier III' : ovr >= 68 ? 'Tier II' : 'Tier I';
    const rarity = ovr >= 92 ? 'mythic' : ovr >= 86 ? 'elite' : ovr >= 78 ? 'rare' : 'core';

    return {
        ovr,
        pace,
        agility,
        shooting,
        durability,
        tactical,
        progression,
        accuracy,
        shotProgress,
        selectedByPercent,
        tier,
        rarity,
    };
}

function normalizeArcade(value) {
    return {
        score: Number(value.score ?? 0),
        streak: Number(value.streak ?? 0),
        round: Number(value.round ?? 1),
        answers: typeof value.answers === 'object' && value.answers ? value.answers : {},
    };
}

function renderPlayerCard(player, options = {}) {
    const { active = false, selected = false, locked = false, transferOut = false, transferTarget = false, canSelect = true, canTransfer = true } = options;
    const stats = player.stats;
    return `
        <article class="draft-card ${active ? 'is-active' : ''} ${selected ? 'is-selected' : ''} ${locked ? 'is-locked' : ''} ${transferOut ? 'is-transfer-out' : ''}" data-action="focus-player" data-player-id="${escapeHtml(player.id)}">
            <div class="draft-card__top">
                <div class="draft-card__avatar" aria-hidden="true">${escapeHtml(player.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join(''))}</div>
                <div>
                    <div class="draft-card__meta">
                        <span>${escapeHtml(player.team)}</span>
                        <span>${escapeHtml(player.position)}</span>
                    </div>
                    <h3 class="draft-card__name">${escapeHtml(player.name)}</h3>
                </div>
                <div class="draft-card__rating">
                    <strong>${stats.ovr}</strong>
                    <span>OVR</span>
                </div>
            </div>
            <div class="draft-card__mid">
                <div class="draft-card__football-stats">
                    <span><strong>${Number(player.totalPoints ?? 0)}</strong> pts</span>
                    <span><strong>${Number(player.goals ?? player.saves ?? 0)}</strong> ${player.position === 'GK' ? 'saves' : 'goals'}</span>
                    <span><strong>${Number(player.assists ?? player.cleanSheets ?? 0)}</strong> ${player.position === 'GK' ? 'CS' : 'assists'}</span>
                    <span><strong>${Number(player.minutes ?? 0).toLocaleString()}</strong> min</span>
                </div>
                ${renderStatBar('Pace / Agility', stats.pace, stats.agility)}
                ${renderStatBar('Shooting / Finishing', stats.shooting, stats.shotProgress)}
                ${renderStatBar('Durability / Stamina', stats.durability, stats.tactical)}
            </div>
            <div class="draft-card__footer">
                <span>Form ${Number(player.form ?? 0).toFixed(1)}</span>
                <span>£${Number(player.price ?? 0).toFixed(1)}m</span>
                ${transferOut ? `<button type="button" class="draft-card__action is-transfer" data-action="cancel-transfer">Cancel</button>` :
                    selected && canTransfer ? `<button type="button" class="draft-card__action is-transfer" data-action="transfer-out" data-player-id="${escapeHtml(player.id)}">Transfer out</button>` :
                        selected && canSelect ? `<button type="button" class="draft-card__action" data-action="toggle-player" data-player-id="${escapeHtml(player.id)}">Remove</button>` :
                            selected ? `<span class="draft-card__action is-selected">In squad</span>` :
                        transferTarget ? `<button type="button" class="draft-card__action is-transfer" data-action="transfer-in" data-player-id="${escapeHtml(player.id)}">Transfer in</button>` :
                            locked ? `<span class="draft-card__action is-selected">Locked</span>` :
                                canSelect ? `<button type="button" class="draft-card__action" data-action="toggle-player" data-player-id="${escapeHtml(player.id)}">Select</button>` :
                                    `<span class="draft-card__action is-selected">Registration locked</span>`}
            </div>
            <div class="draft-card__badge ${stats.rarity}"></div>
        </article>
    `;
}

function renderStatBar(label, primary, secondary) {
    return `
        <div class="draft-card__metric">
            <div class="draft-card__metric-head">
                <span>${escapeHtml(label)}</span>
                <span>${primary} / ${secondary}</span>
            </div>
            <div class="bar"><span style="width:${Math.min(100, Math.max(primary, secondary))}%"></span></div>
        </div>
    `;
}

function renderPitchBoard(core) {
    const starters = core.getStartingPlayers();
    const [defenderCount, midfielderCount, forwardCount] = core.state.game.formation.split('-').map(Number);
    const groups = [
        { position: 'GK', label: 'Goalkeeper', count: 1, hint: 'Anchor' },
        { position: 'DEF', label: 'Defender', count: defenderCount, hint: 'Back line' },
        { position: 'MID', label: 'Midfielder', count: midfielderCount, hint: 'Engine room' },
        { position: 'FW', label: 'Forward', count: forwardCount, hint: 'Finishers' },
    ];

    return groups.map((group) => {
        const players = starters.filter((player) => player.position === group.position);
        const slots = [];
        for (let index = 0; index < group.count; index += 1) {
            const player = players[index];
            slots.push(player
                ? `
                    <article class="slot is-filled ${player.id === core.state.activePlayerId ? 'is-selected' : ''}" data-action="focus-player" data-player-id="${escapeHtml(player.id)}">
                        <div class="slot__name">${escapeHtml(player.name)}</div>
                        <div class="slot__meta">
                            <span>${escapeHtml(player.team)}</span>
                            <span class="slot__badge">${player.stats.ovr}</span>
                        </div>
                    </article>
                `
                : `
                    <article class="slot">
                        <div class="slot__name">Open ${group.position} slot</div>
                        <div class="slot__meta">
                            <span>${escapeHtml(group.hint)}</span>
                            <span class="slot__badge">${index + 1}/${group.count}</span>
                        </div>
                    </article>
                `);
        }

        return `
            <div class="line-row">
                <div class="line-label">
                    <strong>${group.position}</strong>
                    <span>${group.label} · ${group.count} slots</span>
                </div>
                <div class="line-slots">${slots.join('')}</div>
            </div>
        `;
    }).join('');
}

function renderRadarPanel(player) {
    const stats = player ? player.stats : {
        progression: 50,
        accuracy: 50,
        agility: 50,
        durability: 50,
        tactical: 50,
    };
    const values = [stats.progression, stats.accuracy, stats.agility, stats.durability, stats.tactical];
    const size = 420;
    const cx = 210;
    const cy = 210;
    const radius = 138;
    const ringSteps = 4;
    const angleOffset = -Math.PI / 2;
    const axisAngles = ['Progression', 'Accuracy', 'Agility', 'Durability', 'Tactical'].map((_, index) => angleOffset + (Math.PI * 2 * index) / 5);

    const grid = [];
    for (let step = ringSteps; step >= 1; step -= 1) {
        const r = (radius / ringSteps) * step;
        const points = axisAngles.map((angle) => {
            const point = pointOnCircle(cx, cy, r, angle);
            return `${point.x},${point.y}`;
        }).join(' ');
        grid.push(`<polygon class="grid-line" points="${points}"></polygon>`);
    }

    const axes = axisAngles.map((angle) => {
        const outer = pointOnCircle(cx, cy, radius, angle);
        return `<line class="axis-line" x1="${cx}" y1="${cy}" x2="${outer.x}" y2="${outer.y}"></line>`;
    }).join('');

    const labels = ['Progression', 'Accuracy', 'Agility', 'Durability', 'Tactical'].map((label, index) => {
        const labelPoint = pointOnCircle(cx, cy, radius + 22, axisAngles[index]);
        const anchor = labelPoint.x < cx - 10 ? 'end' : labelPoint.x > cx + 10 ? 'start' : 'middle';
        const dy = labelPoint.y < cy ? -2 : 12;
        return `<text x="${labelPoint.x}" y="${labelPoint.y + dy}" text-anchor="${anchor}">${label}</text>`;
    }).join('');

    const polygonPoints = values.map((value, index) => {
        const scaled = (value / 100) * radius;
        const point = pointOnCircle(cx, cy, scaled, axisAngles[index]);
        return `${point.x},${point.y}`;
    }).join(' ');

    const points = values.map((value, index) => {
        const scaled = (value / 100) * radius;
        const point = pointOnCircle(cx, cy, scaled, axisAngles[index]);
        return `<circle class="radar-point" cx="${point.x}" cy="${point.y}" r="4.5"></circle>`;
    }).join('');

    const ringRadius = 60;
    const ringCircumference = 2 * Math.PI * ringRadius;
    const durabilityOffset = ringCircumference - ringCircumference * (stats.durability / 100);

    return {
        svg: `
            <svg viewBox="0 0 ${size} ${size}" role="img" aria-label="Growth radar">
                <defs>
                    <linearGradient id="ringGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#78e9dd"></stop>
                        <stop offset="100%" stop-color="#d8f85f"></stop>
                    </linearGradient>
                </defs>
                ${grid.join('')}
                ${axes}
                <polygon class="radar-polygon" points="${polygonPoints}"></polygon>
                ${points}
                ${labels}
            </svg>
        `,
        durabilityOffset,
        ringCircumference,
        stats,
    };
}

function renderSquadTable(core) {
    const players = core.getSelectedPlayers();
    if (!players.length) {
        return '<div class="empty-state">No players selected. Build your squad in the Draft layer.</div>';
    }

    return `
        <div class="squad-table">
            ${players.map((player) => `
                <article class="squad-row" data-action="focus-player" data-player-id="${escapeHtml(player.id)}">
                    <div>
                        <strong>${escapeHtml(player.name)}</strong>
                        <span>${escapeHtml(player.team)} · ${escapeHtml(player.position)}</span>
                    </div>
                    <div class="squad-row__meta">
                        <span>OVR ${player.stats.ovr}</span>
                        <span>£${Number(player.price ?? 0).toFixed(1)}m</span>
                    </div>
                </article>
            `).join('')}
        </div>
    `;
}

function renderBadge(label, tone = 'cyan') {
    return `<span class="pill pill--${tone}">${escapeHtml(label)}</span>`;
}

function pointOnCircle(cx, cy, radius, angle) {
    return {
        x: Number((cx + Math.cos(angle) * radius).toFixed(1)),
        y: Number((cy + Math.sin(angle) * radius).toFixed(1)),
    };
}

function loadJson(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return fallback;
        return JSON.parse(raw);
    } catch (_error) {
        return fallback;
    }
}

function ensureGuestId() {
    const existing = localStorage.getItem(LS_KEYS.guestId);
    if (existing) return existing;

    const generated = `guest_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(LS_KEYS.guestId, generated);
    return generated;
}

function describeSquadActionError(error) {
    const code = error instanceof Error ? error.message : String(error || '');
    const messages = {
        invalid_squad_composition: 'The squad needs 2 goalkeepers, 5 defenders, 5 midfielders, and 3 forwards.',
        invalid_squad: 'The squad exceeds the £200m budget or contains invalid player data.',
        team_limit_reached: 'Choose no more than 3 players from the same club.',
        player_unavailable: 'One or more players are no longer available. Refresh the player list and try again.',
        player_not_found: 'A selected player could not be found. Refresh the player list and try again.',
        season_roster_locked: 'Your season squad is already locked. Use transfers to make changes.',
    };
    return messages[code] || code || 'The request could not be completed.';
}

function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}

function escapeHtml(value) {
    const div = document.createElement('div');
    div.textContent = String(value ?? '');
    return div.innerHTML;
}
