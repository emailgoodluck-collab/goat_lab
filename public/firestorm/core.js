import { getFantasyIdToken, getFantasyUser } from './auth.js';

const API_BASE = String(window.__FANTASY_API_BASE__ || '/api').replace(/\/+$/, '');
const POSITION_ORDER = { GK: 1, DEF: 2, MID: 3, FW: 4 };

const LS_KEYS = {
    guestId: 'firestorm.guestId',
    selectedIds: 'firestorm.selectedIds',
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
};

const DEFAULT_ARCADE = {
    score: 0,
    streak: 0,
    round: 1,
    answers: {},
};

const DEFAULT_ACCOUNT = {
    displayName: 'Guest agent',
    bio: '',
    kycStatus: 'not_started',
    trustScore: 28,
    xp: 0,
    level: 1,
    accountLock: 'browser-bound',
    walletAddress: '',
    createdAt: new Date().toISOString(),
    lastActiveAt: new Date().toISOString(),
};

const DEFAULT_WALLET = {
    coins: 75,
    pendingRevenue: 18,
    claimedRevenue: 0,
    withdrawable: 0,
    skipMode: true,
    lastTickAt: new Date().toISOString(),
};

const DEFAULT_GAME = { formation: '3-4-3', captainId: null, freeTransfers: 1, transferHits: 0 };
const SQUAD_BUDGET = 200;

const LOCAL_PLAYER_SEED = [
    { id: 'keeper-01', name: 'Arin Vale', team: 'Northgate', position: 'GK', price: 5.5, form: 6.4, pointsPerGame: 5.8, saves: 118, cleanSheets: 14, minutes: 3150, selectedByPercent: 42, stamina: 88 },
    { id: 'def-01', name: 'Kade Morano', team: 'Northgate', position: 'DEF', price: 6.2, form: 6.9, pointsPerGame: 5.1, goals: 3, assists: 6, tackles: 92, interceptions: 78, minutes: 3280, selectedByPercent: 64, stamina: 91 },
    { id: 'def-02', name: 'Jalen Rook', team: 'Harbor', position: 'DEF', price: 5.8, form: 6.5, pointsPerGame: 4.7, assists: 4, tackles: 88, interceptions: 81, minutes: 3010, selectedByPercent: 51, stamina: 87 },
    { id: 'def-03', name: 'Milo Soren', team: 'Atlas', position: 'DEF', price: 6.0, form: 7.1, pointsPerGame: 5.4, goals: 2, assists: 5, tackles: 95, interceptions: 69, minutes: 3235, selectedByPercent: 68, stamina: 90 },
    { id: 'def-04', name: 'Tariq Lane', team: 'Ember', position: 'DEF', price: 5.6, form: 6.1, pointsPerGame: 4.4, assists: 3, tackles: 84, interceptions: 75, minutes: 2890, selectedByPercent: 38, stamina: 84 },
    { id: 'mid-01', name: 'Ezra Quill', team: 'Harbor', position: 'MID', price: 8.9, form: 7.8, pointsPerGame: 7.3, goals: 7, assists: 11, chancesCreated: 58, minutes: 3120, selectedByPercent: 73, stamina: 86 },
    { id: 'mid-02', name: 'Santi Valez', team: 'Atlas', position: 'MID', price: 9.4, form: 8.2, pointsPerGame: 8.0, goals: 10, assists: 9, chancesCreated: 62, minutes: 3075, selectedByPercent: 81, stamina: 89 },
    { id: 'mid-03', name: 'Luka Ferrin', team: 'Northgate', position: 'MID', price: 7.7, form: 7.0, pointsPerGame: 6.6, goals: 5, assists: 8, chancesCreated: 54, minutes: 2988, selectedByPercent: 57, stamina: 85 },
    { id: 'mid-04', name: 'Imani Cross', team: 'Solace', position: 'MID', price: 8.1, form: 7.4, pointsPerGame: 7.1, goals: 6, assists: 10, chancesCreated: 56, minutes: 3045, selectedByPercent: 67, stamina: 88 },
    { id: 'fw-01', name: 'Theo Rian', team: 'Ember', position: 'FW', price: 11.2, form: 8.8, pointsPerGame: 8.7, goals: 18, assists: 5, shotsOnTarget: 71, minutes: 2895, selectedByPercent: 88, stamina: 83 },
    { id: 'fw-02', name: 'Zane Ochoa', team: 'Harbor', position: 'FW', price: 10.8, form: 8.4, pointsPerGame: 8.1, goals: 16, assists: 6, shotsOnTarget: 66, minutes: 2912, selectedByPercent: 84, stamina: 82 },
    { id: 'fw-03', name: 'Noa Mercer', team: 'Atlas', position: 'FW', price: 9.9, form: 7.6, pointsPerGame: 7.4, goals: 13, assists: 7, shotsOnTarget: 61, minutes: 2760, selectedByPercent: 71, stamina: 80 },
    { id: 'keeper-02', name: 'Rhea Knox', team: 'Solace', position: 'GK', price: 4.7, form: 5.9, pointsPerGame: 4.8, saves: 94, cleanSheets: 9, minutes: 2890, selectedByPercent: 29, stamina: 86 },
    { id: 'def-05', name: 'Owen Finch', team: 'Harbor', position: 'DEF', price: 4.9, form: 6.2, pointsPerGame: 4.9, assists: 5, tackles: 79, interceptions: 65, minutes: 2960, selectedByPercent: 46, stamina: 88 },
    { id: 'mid-05', name: 'Nia Calder', team: 'Ember', position: 'MID', price: 6.8, form: 6.7, pointsPerGame: 6.1, goals: 4, assists: 7, chancesCreated: 49, minutes: 2870, selectedByPercent: 48, stamina: 87 },
];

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
        selectedIds: new Set(loadJson(LS_KEYS.selectedIds, [])),
        activePlayerId: localStorage.getItem(LS_KEYS.activePlayer) || null,
        guestId: ensureGuestId(),
        loading: false,
        error: null,
        filter: localStorage.getItem(LS_KEYS.filter) || 'all',
        query: localStorage.getItem(LS_KEYS.query) || '',
        chat: migrateChatRooms(loadJson(LS_KEYS.chat, [])),
        forumRoom: normalizeForumRoom(localStorage.getItem(LS_KEYS.forumRoom) || 'banter-ground'),
        arcade: normalizeArcade(loadJson(LS_KEYS.arcade, DEFAULT_ARCADE)),
        account: normalizeAccount(loadJson(LS_KEYS.account, DEFAULT_ACCOUNT)),
        wallet: normalizeWallet(loadJson(LS_KEYS.wallet, DEFAULT_WALLET)),
        walletStatus: 'loading',
        walletExists: null,
        walletError: '',
        game: normalizeGame(loadJson(LS_KEYS.game, DEFAULT_GAME)),
        transferOutId: null,
        communityUserId: null,
    };

    const listeners = new Set();

    function emit() {
        listeners.forEach((listener) => listener(state));
    }

    function onChange(listener) {
        listeners.add(listener);
        return () => listeners.delete(listener);
    }

    async function refresh() {
        state.loading = true;
        state.error = null;
        state.players = await loadRosterFromServer();
        await loadAuthenticatedSquad(state);
        await refreshWallet();
        tickRevenue();
        touchAccount();
        if (!state.activePlayerId && state.players.length > 0) {
            state.activePlayerId = state.players[0].id;
        }
        state.loading = false;
        appendSystem(`Loaded ${state.players.length} EPL player records from Firestore.`);
        emit();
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

    function getWalletBalance() {
        return state.walletStatus === 'demo' || state.walletStatus === 'ready'
            ? Number(state.wallet.coins ?? 0)
            : 0;
    }

    function getWalletStatusLabel() {
        if (state.walletStatus === 'loading') return 'Loading your wallet…';
        if (state.walletStatus === 'unavailable') return state.walletError || 'Wallet could not load';
        if (state.walletStatus === 'ready' && state.walletExists === false) return 'No wallet account yet';
        if (state.walletStatus === 'ready') return 'Live wallet';
        return 'Demo only — no real funds';
    }

    function formatWalletAmount(amountMinor) {
        const exponent = Number(state.wallet.currencyExponent ?? 2);
        const currency = String(state.wallet.currency || 'USD').toUpperCase();
        const amount = Number(amountMinor ?? 0);
        if (!Number.isInteger(exponent)
            || exponent < 0
            || exponent > 4
            || !/^[A-Z]{3}$/.test(currency)
            || !Number.isSafeInteger(amount)) {
            return 'Unavailable';
        }
        try {
            return new Intl.NumberFormat(undefined, {
                style: 'currency',
                currency,
                minimumFractionDigits: exponent,
                maximumFractionDigits: exponent,
            }).format(amount / (10 ** exponent));
        } catch (error) {
            console.error('Wallet currency formatting failed:', error);
            return 'Unavailable';
        }
    }

    function getAvailableEarningsFormatted() {
        if (state.walletStatus === 'demo') return formatDollars(getWalletBalance());
        if (state.walletStatus === 'ready') return formatWalletAmount(state.wallet.availableEarningsMinor);
        return '—';
    }

    function getPendingWithdrawalFormatted() {
        if (state.walletStatus === 'demo') return formatDollars(getPendingRevenue());
        if (state.walletStatus === 'ready') return formatWalletAmount(state.wallet.pendingWithdrawalMinor);
        return '—';
    }

    function getWalletDetailAmounts() {
        return {
            locked: formatWalletAmount(state.wallet.lockedEarningsMinor),
            escrowed: formatWalletAmount(state.wallet.escrowedWagersMinor),
            paidOut: formatWalletAmount(state.wallet.paidOutMinor),
        };
    }

    function getPendingRevenue() {
        return state.walletStatus === 'demo' || state.walletStatus === 'ready'
            ? Number(state.wallet.pendingRevenue ?? 0)
            : 0;
    }

    function getClaimedRevenue() {
        return Number(state.wallet.claimedRevenue ?? 0);
    }

    function coinsToDollars(coins) {
        return Number(coins ?? 0) / 100;
    }

    function formatDollars(coins) {
        return `$${coinsToDollars(coins).toFixed(2)}`;
    }

    function getWithdrawableBalance() {
        if (state.walletStatus !== 'demo') return 0;
        if (state.account.kycStatus !== 'verified') {
            return 0;
        }

        return Math.max(0, Math.floor((getWalletBalance() + getPendingRevenue()) * 0.4));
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

    function getKycSummary() {
        const labels = {
            not_started: 'Verification not started',
            pending: 'KYC pending',
            verified: 'KYC verified',
            rejected: 'Verification rejected',
        };
        return labels[state.account.kycStatus] || labels.not_started;
    }

    async function togglePlayer(playerId) {
        const player = state.players.find((candidate) => candidate.id === playerId);
        if (!player) return;

        const selected = state.selectedIds.has(playerId);
        const locked = Boolean(player.draftedBy) && player.draftedBy !== state.guestId && !selected;
        if (locked) {
            appendSystem(`${player.name} is already locked by another local agent.`);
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

        const snapshot = {
            draftedBy: player.draftedBy ?? null,
            draftedAt: player.draftedAt ?? null,
            status: player.status ?? 'available',
        };

        const user = await getFantasyUser();
        if (user) {
            const endpoint = selected ? 'undraft' : 'draft';
            const response = await authenticatedRequest(`/fantasy/${endpoint}`, {
                method: 'POST',
                body: JSON.stringify({ playerId }),
            });
            if (!response.ok) {
                const payload = await response.json().catch(() => ({}));
                appendSystem(`Draft action failed: ${payload.error || `server_${response.status}`}.`);
                emit();
                return;
            }
        }

        if (selected) {
            state.selectedIds.delete(playerId);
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
        saveGame();
        awardAccountProgress(5, 2, 0.65);
        appendSystem(`${player.name} ${selected ? 'released' : 'drafted'} ${user ? 'on the live Firestore board' : 'into the local Firestorm board'}.`);
        emit();
    }

    function beginTransfer(playerId) {
        if (!state.selectedIds.has(playerId)) {
            appendSystem('Select a player already in your squad to transfer out.');
            emit();
            return;
        }
        state.transferOutId = playerId;
        state.activePlayerId = playerId;
        appendSystem('Transfer out selected. Choose an available replacement from the player cards.');
        emit();
    }

    function cancelTransfer() {
        state.transferOutId = null;
        appendSystem('Transfer mode cancelled.');
        emit();
    }

    async function completeTransfer(playerId) {
        const outgoing = state.players.find((candidate) => candidate.id === state.transferOutId);
        const incoming = state.players.find((candidate) => candidate.id === playerId);
        if (!outgoing || !incoming || outgoing.id === incoming.id) {
            appendSystem('Choose a different available player to complete the transfer.');
            emit();
            return;
        }
        const locked = Boolean(incoming.draftedBy) && incoming.draftedBy !== state.guestId;
        if (locked) {
            appendSystem(`${incoming.name} is already locked by another local agent.`);
            emit();
            return;
        }
        const availableBudget = getBudgetRemaining() + Number(outgoing.price ?? 0);
        if (Number(incoming.price ?? 0) > availableBudget) {
            appendSystem(`Transfer blocked: ${incoming.name} costs £${Number(incoming.price ?? 0).toFixed(1)}m but only £${availableBudget.toFixed(1)}m is available.`);
            emit();
            return;
        }
        const user = await getFantasyUser();
        if (user) {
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
        }
        state.selectedIds.delete(outgoing.id);
        state.selectedIds.add(incoming.id);
        outgoing.draftedBy = null;
        outgoing.draftedAt = null;
        outgoing.status = 'available';
        incoming.draftedBy = user ? user.uid : state.guestId;
        incoming.draftedAt = new Date().toISOString();
        incoming.status = 'drafted';
        if (state.game.captainId === outgoing.id) state.game.captainId = incoming.id;
        if (state.game.freeTransfers > 0) state.game.freeTransfers -= 1;
        else state.game.transferHits += 1;
        state.transferOutId = null;
        state.activePlayerId = incoming.id;
        saveSelection();
        saveGame();
        appendSystem(`${outgoing.name} transferred out for ${incoming.name}${user ? ' on the live Firestore board' : ''}.`);
        emit();
    }

    async function clearBoard() {
        const selected = getSelectedPlayers();
        if (!selected.length) {
            appendSystem('No locked players on the board to clear.');
            emit();
            return;
        }

        appendSystem(`Clearing ${selected.length} locked slots from the local board...`);
        emit();

        state.selectedIds = new Set();
        state.game.captainId = null;
        state.game.freeTransfers = 1;
        state.game.transferHits = 0;
        state.transferOutId = null;
        saveSelection();
        saveGame();
        awardAccountProgress(2, 1, 0.3);
        appendSystem('Board cleared and local database updated.');
        emit();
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
        state.forumRoom = room;
        localStorage.setItem(LS_KEYS.forumRoom, room);
        emit();
    }

    function setFormation(formation) {
        const allowed = ['3-4-3', '3-5-2', '4-4-2', '4-5-1', '4-3-3', '5-3-2', '5-4-1'];
        if (!allowed.includes(formation)) return;
        state.game.formation = formation;
        saveGame();
        appendSystem(`Formation set to ${formation} for the next local gameweek.`);
        emit();
    }

    function setCaptain(playerId) {
        if (!state.selectedIds.has(playerId)) return;
        state.game.captainId = playerId;
        saveGame();
        const player = state.players.find((entry) => entry.id === playerId);
        appendSystem(`${player?.name || 'Selected player'} is now captain.`);
        emit();
    }

    function getStartingPlayers() {
        const [defenders, midfielders, forwards] = state.game.formation.split('-').map(Number);
        const limits = { GK: 1, DEF: defenders, MID: midfielders, FW: forwards };
        const selected = getSelectedPlayers();
        return Object.entries(limits).flatMap(([position, count]) => selected.filter((player) => player.position === position).slice(0, count));
    }

    function getCommunityLeaderboard(count = 100) {
        const stored = loadJson('firestorm.communityLeaderboard', []);
        if (!Array.isArray(stored) || stored.length === 0) {
            return [];
        }

        return stored.slice(0, count).map((entry, index) => ({
            id: String(entry?.id || `manager-${index + 1}`),
            name: String(entry?.name || `Manager ${index + 1}`),
            points: Number(entry?.points ?? 0),
            stars: clamp(Number(entry?.stars ?? 0), 0, 10),
            weeklyPoints: Number(entry?.weeklyPoints ?? 0),
            active: Boolean(entry?.active ?? true),
        }));
    }

    function setCommunityUser(userId) {
        state.communityUserId = userId;
        emit();
    }

    function postChat(text) {
        const trimmed = String(text || '').trim();
        if (!trimmed) return;
        const room = state.forumRoom;

        state.chat.push({
            role: 'manager',
            room,
            text: trimmed,
            time: new Date().toISOString(),
        });
        state.chat = state.chat.slice(-80);
        saveChat();
        awardWalletRevenue(1.5, 1, 0.25);
        emit();

        window.setTimeout(() => {
            state.chat.push({
                role: 'assistant',
                room,
                text: `Firestorm acknowledges: "${trimmed.slice(0, 72)}${trimmed.length > 72 ? '...' : ''}"`,
                time: new Date().toISOString(),
            });
            state.chat = state.chat.slice(-80);
            saveChat();
            emit();
        }, 220);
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
            awardWalletRevenue(choice.points, 4, 1.2);
        } else {
            state.arcade.streak = 0;
            awardWalletRevenue(1, 1, 0.15);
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

    function setSkipMode(skipMode) {
        if (!ensureDemoWallet('change revenue settings')) return;
        state.wallet.skipMode = Boolean(skipMode);
        saveWallet();
        appendSystem(state.wallet.skipMode ? 'Revenue will stack in the pending vault.' : 'Revenue now flows directly to spendable coins.');
        emit();
    }

    function claimPendingRevenue() {
        if (!ensureDemoWallet('claim demo revenue')) return;
        const amount = Number(state.wallet.pendingRevenue ?? 0);
        if (amount <= 0) {
            appendSystem('No pending revenue is ready to claim yet.');
            emit();
            return;
        }

        state.wallet.coins += amount;
        state.wallet.pendingRevenue = 0;
        state.wallet.claimedRevenue = Number((getClaimedRevenue() + amount).toFixed(2));
        saveWallet();
        awardAccountProgress(2, 1, 0.4);
        appendSystem(`Claimed ${amount.toFixed(1)} coins from accumulated activity revenue.`);
        emit();
    }

    function requestWithdrawal() {
        if (!ensureDemoWallet('request a demo withdrawal')) return;
        if (state.account.kycStatus !== 'verified') {
            appendSystem('Withdrawal is locked until KYC verification is complete.');
            emit();
            return;
        }

        const hasWalletRoute = state.account.wallets.some((wallet) => wallet.address);
        if (!state.account.walletAddress && !hasWalletRoute) {
            appendSystem('Add a verified wallet address before requesting withdrawal.');
            emit();
            return;
        }

        const amount = getWithdrawableBalance();
        if (amount <= 0) {
            appendSystem('No withdrawable balance is available yet.');
            emit();
            return;
        }

        state.wallet.coins = Math.max(0, state.wallet.coins - amount);
        saveWallet();
        awardAccountProgress(1, 0, 0.2);
        appendSystem(`Withdrawal request staged for ${amount} coins to the verified crypto route.`);
        emit();
    }

    function setKycStatus(status) {
        const allowed = ['not_started', 'pending', 'verified', 'rejected'];
        if (!allowed.includes(status)) return;

        state.account.kycStatus = status;
        state.account.lastActiveAt = new Date().toISOString();
        saveAccount();
        appendSystem(status === 'verified'
            ? 'Identity verified. Withdrawal lane unlocked.'
            : status === 'pending'
                ? 'Identity review submitted. Withdrawal lane remains locked.'
                : 'Verification state updated.');
        emit();
    }

    function setWalletAddress(address) {
        state.account.walletAddress = String(address || '').trim();
        saveAccount();
        emit();
    }

    function updateProfile(field, value) {
        if (!['displayName', 'bio'].includes(field)) return;
        state.account[field] = String(value || '').slice(0, field === 'bio' ? 180 : 48);
        saveAccount();
    }

    function addWallet() {
        state.account.wallets.push({ id: `wallet-${Date.now()}`, asset: 'USDT', network: 'Ethereum', address: '' });
        saveAccount();
        emit();
    }

    function removeWallet(walletId) {
        state.account.wallets = state.account.wallets.filter((wallet) => wallet.id !== walletId);
        saveAccount();
        emit();
    }

    function updateWallet(walletId, field, value) {
        if (!['asset', 'network', 'address'].includes(field)) return;
        const wallet = state.account.wallets.find((entry) => entry.id === walletId);
        if (!wallet) return;
        wallet[field] = String(value || '').trim();
        saveAccount();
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
            trust: {
                title: 'Trust Center',
                eyebrow: 'Account & Wallet',
                description: 'User progression, local earned-coin controls, identity status, and withdrawal readiness.',
            },
            community: {
                title: 'Community',
                eyebrow: 'Global Grid',
                description: 'Top managers, direct challenges, and a focused live shout stream.',
            },
            leaderboard: {
                title: 'Leaderboard',
                eyebrow: 'The Table',
                description: 'Real-time standings, user progression, and performance tiers.',
            },
            forum: {
                title: 'Forum',
                eyebrow: 'The Forum',
                description: 'Banter Ground, draft chat, prediction lanes, and support.',
            },
            nexus: {
                title: 'The Nexus',
                eyebrow: 'Challenge & Fantasy',
                description: 'FIFA-style draft cards, matchup simulation, and the growth radar.',
            },
            profile: {
                title: 'User Profile',
                eyebrow: 'Private Profile',
                description: 'Identity trust, coins, KYC, and withdrawal controls.',
            },
            arcade: {
                title: 'The Arcade',
                eyebrow: 'Gamified Box',
                description: 'Quizzes, earned coins, and the revenue skip loop.',
            },
        };
        return map[route] || map.draft;
    }

    function tickRevenue() {
        if (state.walletStatus !== 'demo') return;
        const now = Date.now();
        const lastTick = Date.parse(state.wallet.lastTickAt || '') || now;
        const elapsedMinutes = Math.max(0, (now - lastTick) / 60000);
        if (elapsedMinutes < 0.25) return;

        const generated = clamp(Number((elapsedMinutes * 0.45).toFixed(2)), 0, 18);
        if (generated <= 0) {
            state.wallet.lastTickAt = new Date(now).toISOString();
            saveWallet();
            return;
        }

        if (state.wallet.skipMode) {
            state.wallet.pendingRevenue = Number((state.wallet.pendingRevenue + generated).toFixed(2));
        } else {
            state.wallet.coins = Number((state.wallet.coins + generated).toFixed(2));
        }

        state.wallet.lastTickAt = new Date(now).toISOString();
        state.account.xp += Math.max(1, Math.round(generated / 2));
        state.account.trustScore = clamp(state.account.trustScore + 1, 0, 100);
        syncAccountLevel();
        saveWallet();
        saveAccount();
    }

    function awardWalletRevenue(coins, xp, revenueMultiplier = 0.25) {
        const earned = clamp(Number((coins * revenueMultiplier).toFixed(2)), 0, 99);
        if (state.walletStatus === 'demo') {
            if (state.wallet.skipMode) {
                state.wallet.pendingRevenue = Number((state.wallet.pendingRevenue + earned).toFixed(2));
            } else {
                state.wallet.coins = Number((state.wallet.coins + earned).toFixed(2));
            }
            saveWallet();
        }

        state.account.xp += xp;
        state.account.trustScore = clamp(state.account.trustScore + 1, 0, 100);
        syncAccountLevel();
        saveAccount();
    }

    function awardAccountProgress(coins, xp, trust) {
        if (state.walletStatus === 'demo') {
            state.wallet.coins = Number((state.wallet.coins + coins).toFixed(2));
            saveWallet();
        }
        state.account.xp += xp;
        state.account.trustScore = clamp(state.account.trustScore + trust, 0, 100);
        syncAccountLevel();
        saveAccount();
    }

    function ensureDemoWallet(action) {
        if (state.walletStatus === 'demo') return true;
        appendSystem('Real wallet balances are read-only here. ' + action + ' is not available.');
        emit();
        return false;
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
    }

    function saveChat() {
        localStorage.setItem(LS_KEYS.chat, JSON.stringify(state.chat));
    }

    function saveArcade() {
        localStorage.setItem(LS_KEYS.arcade, JSON.stringify(state.arcade));
    }

    function saveAccount() {
        localStorage.setItem(LS_KEYS.account, JSON.stringify(state.account));
    }

    function saveWallet() {
        if (state.walletStatus !== 'demo') return;
        localStorage.setItem(LS_KEYS.wallet, JSON.stringify(state.wallet));
    }

    function saveGame() {
        localStorage.setItem(LS_KEYS.game, JSON.stringify(state.game));
    }

    return {
        state,
        onChange,
        refresh,
        getActivePlayer,
        getSelectedPlayers,
        getFilteredPlayers,
        getBudgetRemaining,
        getSquadBudget: () => SQUAD_BUDGET,
        getWalletBalance,
        getWalletStatusLabel,
        getAvailableEarningsFormatted,
        getPendingWithdrawalFormatted,
        getWalletDetailAmounts,
        getPendingRevenue,
        getClaimedRevenue,
        coinsToDollars,
        formatDollars,
        getWithdrawableBalance,
        getAverageOvr,
        getProgressionPercent,
        getProgressionLabel,
        getKycSummary,
        getStartingPlayers,
        getCommunityLeaderboard,
        togglePlayer,
        beginTransfer,
        cancelTransfer,
        completeTransfer,
        clearBoard,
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
        setSkipMode,
        claimPendingRevenue,
        requestWithdrawal,
        setKycStatus,
        setWalletAddress,
        updateProfile,
        addWallet,
        removeWallet,
        updateWallet,
        tickRevenue,
        refreshWallet,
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

function loadLocalRoster() {
    return LOCAL_PLAYER_SEED
        .map(normalizePlayer)
        .sort((a, b) => {
            const ovrDelta = b.stats.ovr - a.stats.ovr;
            if (ovrDelta !== 0) return ovrDelta;
            return (b.stats.selectedByPercent - a.stats.selectedByPercent) || (POSITION_ORDER[a.position] - POSITION_ORDER[b.position]);
        });
}

async function loadRosterFromServer() {
    try {
        const response = await fetch(`${API_BASE}/fantasy/players`);
        if (!response.ok) throw new Error(`player feed ${response.status}`);
        const payload = await response.json();
        const players = Array.isArray(payload.players) ? payload.players : [];
        if (!players.length) throw new Error('empty player feed');
        return players
            .map(normalizeBackendPlayer)
            .sort((a, b) => {
                const ovrDelta = b.stats.ovr - a.stats.ovr;
                if (ovrDelta !== 0) return ovrDelta;
                return (b.stats.selectedByPercent - a.stats.selectedByPercent) || (POSITION_ORDER[a.position] - POSITION_ORDER[b.position]);
            });
    } catch (_error) {
        return loadLocalRoster();
    }

    async function authenticatedRequest(path, options = {}) {
        const token = await getFantasyIdToken();
        if (!token) {
            return new Response(JSON.stringify({ success: false, error: 'auth_required' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' },
            });
        }

        async function refreshWallet() {
            const user = await getFantasyUser();
            if (!user) {
                state.walletStatus = 'demo';
                state.walletExists = null;
                state.walletError = '';
                emit();
                return;
            }

            state.walletStatus = 'loading';
            state.walletExists = null;
            state.walletError = '';
            state.wallet = normalizeWallet({
                coins: 0,
                pendingRevenue: 0,
                claimedRevenue: 0,
                availableEarningsMinor: 0,
                lockedEarningsMinor: 0,
                escrowedWagersMinor: 0,
                pendingWithdrawalMinor: 0,
                paidOutMinor: 0,
                currency: 'USD',
                currencyExponent: 2,
            });
            emit();

            try {
                const response = await authenticatedRequest('/fantasy/me/wallet');
                if (!response.ok) {
                    const payload = await response.json().catch((error) => {
                        console.error('Wallet error response could not be parsed:', error);
                        return {};
                    });
                    const errors = {
                        auth_required: 'Sign in to view your wallet.',
                        invalid_auth_token: 'Your sign-in expired. Sign in again to view your wallet.',
                        wallet_access_denied: 'You do not have permission to view this wallet.',
                        firestore_unavailable: 'Wallet service is temporarily unavailable.',
                    };
                    state.walletStatus = 'unavailable';
                    state.walletError = errors[payload.error] || 'Wallet could not load.';
                    console.error('Wallet request failed:', response.status, payload.error || 'unknown_error');
                    return;
                }

                const payload = await response.json();
                if (payload.success !== true || (payload.exists !== false && payload.exists !== true)) {
                    throw new Error('Wallet response did not match the expected format.');
                }
                if (payload.exists && (!payload.wallet || typeof payload.wallet !== 'object')) {
                    throw new Error('Wallet response is missing its wallet data.');
                }

                state.walletExists = payload.exists;
                state.wallet = normalizeWallet({
                    ...(payload.wallet || {}),
                    coins: payload.wallet?.coins ?? 0,
                    pendingRevenue: payload.wallet?.pendingRevenue ?? 0,
                    claimedRevenue: payload.wallet?.claimedRevenue ?? 0,
                    availableEarningsMinor: payload.wallet?.availableEarningsMinor ?? 0,
                    lockedEarningsMinor: payload.wallet?.lockedEarningsMinor ?? 0,
                    escrowedWagersMinor: payload.wallet?.escrowedWagersMinor ?? 0,
                    pendingWithdrawalMinor: payload.wallet?.pendingWithdrawalMinor ?? 0,
                    paidOutMinor: payload.wallet?.paidOutMinor ?? 0,
                    currency: payload.wallet?.currency ?? 'USD',
                    currencyExponent: payload.wallet?.currencyExponent ?? 2,
                });
                state.walletStatus = 'ready';
            } catch (error) {
                state.walletStatus = 'unavailable';
                state.walletError = 'Wallet could not load. Try refreshing.';
                console.error('Wallet refresh failed:', error);
            } finally {
                emit();
            }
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

    async function loadAuthenticatedSquad(state) {
        const user = await getFantasyUser();
        if (!user) return;

        const response = await authenticatedRequest('/fantasy/me/squad');
        if (!response.ok) {
            throw new Error(`squad ${response.status}`);
        }

        const payload = await response.json();
        const ids = Array.isArray(payload.squad)
            ? payload.squad.map((player) => String(player.playerId || player.id)).filter(Boolean)
            : [];
        state.selectedIds = new Set(ids);
        state.selectedIds.forEach((id) => {
            const player = state.players.find((candidate) => candidate.id === id);
            if (player) {
                player.draftedBy = user.uid;
                player.status = 'drafted';
            }
        });
        saveSelection();
    }
}

function normalizeBackendPlayer(player) {
    return normalizePlayer({
        id: String(player.id || player.player_id || player.name || `player-${Math.random().toString(36).slice(2, 10)}`),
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
    return {
        displayName: String(value.displayName || DEFAULT_ACCOUNT.displayName),
        bio: String(value.bio || DEFAULT_ACCOUNT.bio),
        kycStatus: ['not_started', 'pending', 'verified', 'rejected'].includes(value.kycStatus) ? value.kycStatus : DEFAULT_ACCOUNT.kycStatus,
        trustScore: clamp(Number(value.trustScore ?? DEFAULT_ACCOUNT.trustScore), 0, 100),
        xp,
        level: Math.max(1, Number(value.level ?? Math.floor(xp / 100) + 1)),
        accountLock: String(value.accountLock || DEFAULT_ACCOUNT.accountLock),
        walletAddress: String(value.walletAddress || DEFAULT_ACCOUNT.walletAddress),
        wallets: Array.isArray(value.wallets) ? value.wallets.map((wallet, index) => ({
            id: String(wallet?.id || `wallet-${index}`),
            asset: String(wallet?.asset || 'USDT'),
            network: String(wallet?.network || 'Ethereum'),
            address: String(wallet?.address || ''),
        })) : [],
        createdAt: String(value.createdAt || DEFAULT_ACCOUNT.createdAt),
        lastActiveAt: String(value.lastActiveAt || DEFAULT_ACCOUNT.lastActiveAt),
    };
}

function normalizeGame(value) {
    const formations = ['3-4-3', '3-5-2', '4-4-2', '4-5-1', '4-3-3', '5-3-2', '5-4-1'];
    return {
        formation: formations.includes(value.formation) ? value.formation : '3-4-3',
        captainId: value.captainId ? String(value.captainId) : null,
        freeTransfers: clamp(Number(value.freeTransfers ?? 1), 0, 5),
        transferHits: Math.max(0, Number(value.transferHits ?? 0)),
    };
}

function normalizeWallet(value) {
    return {
        coins: Number(value.coins ?? DEFAULT_WALLET.coins),
        pendingRevenue: Number(value.pendingRevenue ?? DEFAULT_WALLET.pendingRevenue),
        claimedRevenue: Number(value.claimedRevenue ?? DEFAULT_WALLET.claimedRevenue),
        withdrawable: Number(value.withdrawable ?? DEFAULT_WALLET.withdrawable),
        availableEarningsMinor: Number(value.availableEarningsMinor ?? 0),
        lockedEarningsMinor: Number(value.lockedEarningsMinor ?? 0),
        escrowedWagersMinor: Number(value.escrowedWagersMinor ?? 0),
        pendingWithdrawalMinor: Number(value.pendingWithdrawalMinor ?? 0),
        paidOutMinor: Number(value.paidOutMinor ?? 0),
        currency: String(value.currency ?? 'USD'),
        currencyExponent: Number(value.currencyExponent ?? 2),
        skipMode: Boolean(value.skipMode ?? DEFAULT_WALLET.skipMode),
        lastTickAt: String(value.lastTickAt || DEFAULT_WALLET.lastTickAt),
    };
}

function normalizeForumRoom(value) {
    const allowed = new Set(['banter-ground', 'draft-lab', 'prediction-desk', 'wallet-support', 'club-rivals']);
    return allowed.has(value) ? value : 'banter-ground';
}

function migrateChatRooms(entries) {
    return Array.isArray(entries)
        ? entries.map((entry) => ({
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
    const { active = false, selected = false, locked = false, transferOut = false, transferTarget = false } = options;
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
                    selected ? `<button type="button" class="draft-card__action is-transfer" data-action="transfer-out" data-player-id="${escapeHtml(player.id)}">Transfer out</button>` :
                        transferTarget ? `<button type="button" class="draft-card__action is-transfer" data-action="transfer-in" data-player-id="${escapeHtml(player.id)}">Transfer in</button>` :
                            locked ? `<span class="draft-card__action is-selected">Locked</span>` :
                                `<button type="button" class="draft-card__action" data-action="toggle-player" data-player-id="${escapeHtml(player.id)}">Select</button>`}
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
    const selected = core.getSelectedPlayers();
    const groups = [
        { position: 'GK', label: 'Goalkeeper', count: 1, hint: 'Anchor' },
        { position: 'DEF', label: 'Defender', count: 4, hint: 'Back line' },
        { position: 'MID', label: 'Midfielder', count: 4, hint: 'Engine room' },
        { position: 'FW', label: 'Forward', count: 2, hint: 'Finishers' },
    ];

    return groups.map((group) => {
        const players = selected.filter((player) => player.position === group.position);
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

function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}

function escapeHtml(value) {
    const div = document.createElement('div');
    div.textContent = String(value ?? '');
    return div.innerHTML;
}
