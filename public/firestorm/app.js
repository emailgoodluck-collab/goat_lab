import { createFirestormCore } from './core.js?v=20261105-wager-wallet-1';
import {
    getFantasyUser,
    getFantasyAuthInitializationError,
    getFantasyIdToken,
    initializeFantasyAuth,
    subscribeFantasyAuthState,
    sendFantasyPasswordReset,
    signInWithEmail,
    signOutFantasyUser,
} from './auth.js?v=20261014-auth-session-race-2';
import { getAuthErrorMessage } from './auth-errors.js?v=20261009-email-auth-1';
import { renderDraftRoute } from './views/draft.js?v=20261014-guest-draft-3';
import { renderForumRoute, setForumSearchQuery } from './views/forum.js?v=20261015-banter-ground-2';
import { renderProfileRoute } from './views/profile.js?v=20261025-activity-earnings-1';
import { renderFantasyHubRoute } from './views/fantasy-hub.js?v=20261009-roster-lock-1';
import { renderChallengeRoute } from './views/challenge.js?v=20261105-wager-wallet-1';
import { renderLeaderboardRoute } from './views/leaderboard.js?v=20261028-manager-lineup-1';
import { renderLineupRoute } from './views/lineup.js?v=20261028-weekly-lineup-1';
import { renderHistoryRoute } from './views/history.js?v=20261028-manager-lineup-1';

const ROUTES = {
    fantasy: renderFantasyHubRoute,
    'fantasy-hub': renderFantasyHubRoute,
    leaderboard: renderLeaderboardRoute,
    history: renderHistoryRoute,
    challenge: renderChallengeRoute,
    draft: renderDraftRoute,
    lineup: renderLineupRoute,
    community: renderForumRoute,
    forum: renderForumRoute,
    profile: renderProfileRoute,
};

const NON_EARNING_ROSTER_ACTIONS = new Set([
    'toggle-player',
    'auto-pick-squad',
    'lock-season-roster',
    'transfer-out',
    'transfer-in',
    'cancel-transfer',
    'set-formation',
    'set-captain',
    'toggle-starting-player',
    'confirm-lineup',
    'refresh-roster',
]);

const APP_NAV_ITEMS = [
    ['fantasy', 'Game home', '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V10Z"/>'],
    ['draft', 'Draft', '<path d="M12 3 4.5 7v10L12 21l7.5-4V7L12 3Z"/><path d="m4.5 7 7.5 4 7.5-4M12 11v10"/>'],
    ['lineup', 'Lineup', '<path d="M4 4h16v16H4z"/><path d="M4 9h16M4 15h16M9 4v5m6-5v5m-6 6v6m6-6v6"/>'],
    ['challenge', 'Challenges', '<path d="M7 4H4v3"/><path d="M4 7a8 8 0 1 1-.4 5"/><path d="M17 20h3v-3"/><path d="M20 17a8 8 0 0 1 .4-5"/>'],
    ['forum', 'Forum', '<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 9h8M8 12h5"/>'],
    ['leaderboard', 'League', '<path d="M5 20V10h4v10M10 20V4h4v16M15 20v-8h4v8"/><path d="M3 20h18"/>'],
    ['profile', 'Account', '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>'],
];

const core = createFirestormCore();
const app = document.getElementById('firestormApp');

app.innerHTML = `
    <div class="firestorm-app">
        <header id="firestormTopbar" class="firestorm-topbar firestorm-topbar--routed">
            <a class="brand" href="/" aria-label="Back to the Goal Diggers main page">
                <span class="brand-mark">G</span>
                Goal Diggers
            </a>

            <nav id="firestormNav" class="app-primary-nav" aria-label="App navigation">
                ${APP_NAV_ITEMS.map(([route, label, icon]) => `
                    <a class="app-primary-nav__link" href="#${route}" data-route="${route}" aria-label="${label}" title="${label}">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg>
                        <span>${label}</span>
                    </a>
                `).join('')}
                <a class="app-primary-nav__link" href="/" aria-label="Back to the Goal Diggers main page" title="Main site">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9v12h14V9M9 21v-7h6v7"/></svg>
                    <span>Main site</span>
                </a>
            </nav>

            <div class="topbar-actions">
                <button type="button" class="topbar-metric topbar-wallet" data-action="toggle-wallet-balance"
                    aria-label="Reveal coin balance">
                    <span><span class="topbar-wallet__icon" aria-hidden="true">◈</span> Coins</span>
                    <strong data-coin-balance>••••</strong>
                </button>
                <span class="topbar-metric-mask">
                    <a class="topbar-metric" href="#draft" data-route="draft" aria-label="Open my squad">
                        <span>My squad</span>
                        <strong><span id="selectedCount">0</span>/15</strong>
                    </a>
                    <span class="topbar-metric-mask__cover" aria-hidden="true"></span>
                </span>
            </div>
        </header>

        <section class="route-shell">
            <div class="auth-session" aria-label="Account sign-in">
                <span id="authSessionStatus" role="status">Checking sign-in status…</span>
                <button id="authSignOutButton" type="button" class="auth-session__button" data-action="auth-sign-out" hidden>Sign out</button>
                <button id="authEmailToggle" type="button" class="auth-session__button" data-action="auth-email-toggle" hidden>Sign in with email</button>
                <span id="authSessionError" class="auth-session__error" role="alert" hidden></span>
                <form id="authEmailForm" class="auth-email" data-action="auth-email-form" hidden>
                    <label for="authEmail">Email</label>
                    <input id="authEmail" name="email" type="email" autocomplete="email" maxlength="254" required>
                    <label for="authPassword">Password</label>
                    <input id="authPassword" name="password" type="password" autocomplete="current-password" minlength="6" required>
                    <button id="authEmailSubmit" type="submit" class="auth-session__button">Sign in</button>
                    <button id="authEmailMode" type="button" class="auth-session__link" data-action="auth-email-mode">Create an account</button>
                    <button id="authPasswordReset" type="button" class="auth-session__link" data-action="auth-password-reset">Forgot password?</button>
                </form>
            </div>
            <div class="route-hero">
                <div>
                    <p id="routeEyebrow" class="eyebrow">Matchday control room · season 2026/27</p>
                    <h1 id="routeTitle">Own the next 90.</h1>
                    <p id="routeDescription">Build your 15. Lock the season. Shape your XI under the lights.</p>
                </div>
                <div class="route-hero__metrics">
                    <div>
                        <span>Squad built</span>
                        <strong><span id="heroSelectedCount">0</span><small> / 15</small></strong>
                    </div>
                    <div>
                        <span>Budget left</span>
                        <strong id="budgetRemaining">£200.0m</strong>
                    </div>
                    <div>
                        <span>Manager tier</span>
                        <strong id="activeTierLabel">Novice</strong>
                    </div>
                </div>
            </div>

            <section id="fantasyProgress" class="progress-shell" aria-label="User progression">
                <div class="progress-shell__copy">
                    <div>
                        <p class="eyebrow">Manager progression</p>
                        <h2 id="progressLabel">Fresh profile</h2>
                    </div>
                    <div class="progress-shell__stats">
                        <span id="progressStat">0% to next tier</span>
                    </div>
                </div>
                <div class="progress-track" aria-hidden="true">
                    <span id="progressFill" class="progress-track__fill" style="width: 12%"></span>
                </div>
            </section>

            <main id="firestormOutlet" class="route-outlet" aria-live="polite"></main>
        </section>
        <footer id="firestormFooter" class="firestorm-footer">
            <span>Goal Diggers Fantasy LLC · Registered Principal Office: 512 Oak Street, Taylor, PA 18517. All rights reserved. For support, contact support@goaldiggersfantasy.com.</span>
            <span class="firestorm-footer__links"><a href="/terms">Terms</a><a href="/privacy">Privacy</a></span>
        </footer>
    </div>
`;

const outlet = document.getElementById('firestormOutlet');
const routeEyebrow = document.getElementById('routeEyebrow');
const routeTitle = document.getElementById('routeTitle');
const routeDescription = document.getElementById('routeDescription');
const activeTierLabel = document.getElementById('activeTierLabel');
const progressLabel = document.getElementById('progressLabel');
const progressStat = document.getElementById('progressStat');
const progressFill = document.getElementById('progressFill');
const selectedCount = document.getElementById('selectedCount');
const heroSelectedCount = document.getElementById('heroSelectedCount');
const budgetRemaining = document.getElementById('budgetRemaining');
const authSessionStatus = document.getElementById('authSessionStatus');
const authSignOutButton = document.getElementById('authSignOutButton');
const authEmailToggle = document.getElementById('authEmailToggle');
const authEmailForm = document.getElementById('authEmailForm');
const authEmail = document.getElementById('authEmail');
const authPassword = document.getElementById('authPassword');
const authEmailSubmit = document.getElementById('authEmailSubmit');
const authEmailMode = document.getElementById('authEmailMode');
const authPasswordReset = document.getElementById('authPasswordReset');
const authSessionError = document.getElementById('authSessionError');
const navLinks = Array.from(document.querySelectorAll('.app-primary-nav__link'));
let forumRouteKey = '';
let forumPollTimer = null;
let walletBalanceVisible = false;
let challengeRouteLoaded = false;
let leaderboardRouteLoaded = false;
let historyRouteLoaded = false;
let authUser = null;
let authEmailModeValue = 'sign-in';

function renderAuthSession() {
    if (authUser) authEmail.value = '';
    authSessionStatus.textContent = authUser
        ? 'Signed in'
        : 'Not signed in';
    authSignOutButton.disabled = false;
    authSignOutButton.hidden = !authUser;
    authEmailToggle.hidden = Boolean(authUser);
    authEmailForm.hidden = Boolean(authUser) || authEmailForm.dataset.open !== 'true';
}

async function refreshSignedInRoute() {
    await core.refresh();
    const route = getRoute();
    if (route === 'forum' || route === 'community') {
        void core.refreshForum();
        void core.refreshLeaderboard();
    } else if (route === 'challenge') {
        void core.refreshChallenges();
    } else if (route === 'leaderboard') {
        void core.refreshLeaderboard();
    } else if (route === 'history') {
        void core.refreshHistory();
    }
}

function getRoute() {
    const raw = String(location.hash || '#fantasy').replace(/^#/, '');
    return Object.prototype.hasOwnProperty.call(ROUTES, raw) ? raw : 'fantasy';
}

function syncWalletBalanceDisplay() {
    const coins = core.state.wallet.coins;
    const walletRecordAvailable = core.state.authenticated
        && core.state.walletExists
        && !core.state.walletError;
    const amount = !walletRecordAvailable || coins === undefined || coins === null || coins === ''
        ? '—'
        : Number.isFinite(Number(coins)) && Number(coins) >= 0
            ? new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(Number(coins))
            : '—';
    document.querySelectorAll('[data-coin-balance]').forEach((element) => {
        element.textContent = walletBalanceVisible ? amount : '••••';
    });
    document.querySelectorAll('[data-action="toggle-wallet-balance"]').forEach((button) => {
        button.setAttribute('aria-label', walletBalanceVisible ? 'Hide coin balance' : 'Reveal coin balance');
    });
    const profileButton = document.querySelector('[data-action="reveal-wallet-balance"]');
    if (profileButton instanceof HTMLButtonElement) {
        profileButton.textContent = walletBalanceVisible ? 'Hide' : 'Reveal';
        profileButton.setAttribute('aria-label', walletBalanceVisible ? 'Hide coin balance' : 'Reveal coin balance');
    }
}

function syncShell(route) {
    const descriptor = core.getRouteDescriptor(route);
    routeEyebrow.textContent = route === 'fantasy' ? 'Matchday control room · season 2026/27' : descriptor.eyebrow;
    routeTitle.textContent = route === 'fantasy' ? 'Own the next 90.' : descriptor.title;
    routeDescription.textContent = route === 'fantasy'
        ? 'Build your 15. Lock the season. Shape your XI under the lights.'
        : descriptor.description;

    const activePlayer = core.getActivePlayer();
    activeTierLabel.textContent = activePlayer ? activePlayer.stats.tier : 'Novice';
    const selectedPlayerCount = core.getSelectedPlayers().length;
    selectedCount.textContent = String(selectedPlayerCount);
    heroSelectedCount.textContent = String(selectedPlayerCount).padStart(2, '0');
    budgetRemaining.textContent = `£${core.getBudgetRemaining().toFixed(1)}m`;
    progressLabel.textContent = core.getProgressionLabel();
    progressStat.textContent = `${core.getProgressionPercent()}% to next tier`;
    progressFill.style.width = `${core.getProgressionPercent()}%`;
    syncWalletBalanceDisplay();

    const isGallery = route === 'fantasy';
    document.getElementById('firestormTopbar').hidden = false;
    document.querySelector('.route-hero').hidden = !isGallery;
    document.getElementById('fantasyProgress').hidden = !isGallery;
    document.getElementById('firestormFooter').hidden = false;

    navLinks.forEach((link) => {
        const active = link.dataset.route === route
            || (route === 'community' && link.dataset.route === 'forum');
        link.classList.toggle('is-active', active);
        link.setAttribute('aria-current', active ? 'page' : 'false');
    });
}

function render() {
    const route = getRoute();
    const renderer = ROUTES[route] || ROUTES.fantasy;
    if (route === 'forum' || route === 'community') {
        const nextForumKey = `${route}:${core.state.forumRoom}`;
        if (forumRouteKey !== nextForumKey) {
            forumRouteKey = nextForumKey;
            void core.refreshForum();
            void core.refreshLeaderboard();
        }
        if (!forumPollTimer) {
            forumPollTimer = window.setInterval(() => {
                if (!authUser || !['forum', 'community'].includes(getRoute())) return;
                void core.refreshForum(false);
                void core.refreshLeaderboard();
            }, 15000);
        }
    } else {
        forumRouteKey = '';
        if (forumPollTimer) {
            window.clearInterval(forumPollTimer);
            forumPollTimer = null;
        }
    }
    if (route === 'challenge' && !challengeRouteLoaded) {
        challengeRouteLoaded = true;
        void core.refreshChallenges();
    } else if (route !== 'challenge') {
        challengeRouteLoaded = false;
    }
    if (route === 'leaderboard' && !leaderboardRouteLoaded) {
        leaderboardRouteLoaded = true;
        void core.refreshLeaderboard();
    } else if (route !== 'leaderboard') {
        leaderboardRouteLoaded = false;
    }
    if (route === 'history' && !historyRouteLoaded) {
        historyRouteLoaded = true;
        void core.refreshHistory();
    } else if (route !== 'history') {
        historyRouteLoaded = false;
    }
    syncShell(route);
    if (typeof window.renderFantasyRoute !== 'function') {
        throw new Error('Fantasy route renderer has not been initialized.');
    }
    window.renderFantasyRoute(outlet, renderer(core), route);
    syncWalletBalanceDisplay();
    document.title = `Goal Diggers Fantasy | ${core.getRouteDescriptor(route).title}`;
}

async function dispatchActivityTelemetry(actionType) {
    if (!authUser) return;
    if (!window.crypto?.randomUUID) {
        console.error('Activity measurement was not recorded: secure event IDs are unavailable.');
        return;
    }

    try {
        const idToken = await getFantasyIdToken();
        if (!idToken) return;
        const apiBase = String(window.__FANTASY_API_BASE__ || '/api').replace(/\/+$/, '');
        const response = await fetch(`${apiBase}/fantasy/me/activity`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
                eventId: window.crypto.randomUUID(),
                actionType,
            }),
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok || payload.success !== true) {
            throw new Error(payload.error || `activity_credit_${response.status}`);
        }
        if (payload.activity?.alreadyProcessed !== true) {
            await core.refreshWallet();
        }
    } catch (error) {
        console.error('Activity coin credit failed:', error);
    }
}

let lastNavigationLocation = '';

function dispatchNavigationTelemetry() {
    const locationKey = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (locationKey === lastNavigationLocation) return;
    lastNavigationLocation = locationKey;
    void dispatchActivityTelemetry('APP_NAVIGATION');
}

document.addEventListener('click', (event) => {
    if (!event.isTrusted || !(event.target instanceof Element)) return;
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (action && NON_EARNING_ROSTER_ACTIONS.has(action)) return;
    if (event.target.closest('a[href^="#"], [data-action="navigate"], button[type="submit"], input, select, textarea')) {
        return;
    }
    const actionType = event.target.closest('[data-track-activity="TEST_ACTION"]')
        ? 'TEST_ACTION'
        : 'UI_INTERACTION';
    void dispatchActivityTelemetry(actionType);
});

document.addEventListener('change', (event) => {
    if (event.isTrusted && event.target instanceof Element
        && event.target.matches('input, select, textarea')) {
        void dispatchActivityTelemetry('UI_INTERACTION');
    }
});

document.addEventListener('submit', (event) => {
    if (event.isTrusted && event.target instanceof HTMLFormElement) {
        void dispatchActivityTelemetry('UI_INTERACTION');
    }
});

document.addEventListener('click', async (event) => {
    const action = event.target.closest('[data-action]');
    if (!action) return;

    const { action: name } = action.dataset;

    if (name === 'auth-email-toggle') {
        authEmailForm.dataset.open = 'true';
        authEmailForm.hidden = false;
        authEmail.focus();
        return;
    }

    if (name === 'auth-email-mode') {
        authEmailModeValue = authEmailModeValue === 'sign-in' ? 'sign-up' : 'sign-in';
        const creating = authEmailModeValue === 'sign-up';
        authEmailForm.dataset.mode = authEmailModeValue;
        authEmailSubmit.textContent = creating ? 'Create account' : 'Sign in';
        authEmailMode.textContent = creating ? 'Already have an account? Sign in' : 'Create an account';
        authPassword.autocomplete = creating ? 'new-password' : 'current-password';
        authPasswordReset.hidden = creating;
        authSessionError.hidden = true;
        return;
    }

    if (name === 'auth-password-reset') {
        action.disabled = true;
        authSessionError.hidden = true;
        try {
            await sendFantasyPasswordReset(authEmail.value);
            authSessionError.textContent = 'If an account exists for that address, Firebase will send a password reset email.';
            authSessionError.hidden = false;
        } catch (error) {
            authSessionError.textContent = getAuthErrorMessage(error);
            authSessionError.hidden = false;
        } finally {
            action.disabled = false;
        }
        return;
    }

    if (name === 'auth-sign-out') {
        action.disabled = true;
        try {
            await signOutFantasyUser();
            authUser = null;
            core.clearAccountSquad();
            renderAuthSession();
            window.location.reload();
        } catch (error) {
            authSessionError.textContent = getAuthErrorMessage(error);
            authSessionError.hidden = false;
            action.disabled = false;
        }
        return;
    }

    if (name === 'set-filter') {
        core.setFilter(action.dataset.filter || 'all');
        return;
    }

    if (name === 'navigate') {
        location.hash = action.dataset.route || 'fantasy';
        return;
    }

    if (name === 'select-history-gameweek') {
        void core.selectHistoryGameweek(action.dataset.gameweek);
        return;
    }

    if (name === 'toggle-starting-player') {
        core.toggleStartingPlayer(action.dataset.playerId);
        return;
    }

    if (name === 'focus-player') {
        core.setActivePlayer(action.dataset.playerId);
        return;
    }

    if (name === 'toggle-player') {
        core.togglePlayer(action.dataset.playerId);
        return;
    }

    if (name === 'auto-pick-squad') {
        core.autoPickSquad();
        return;
    }

    if (name === 'lock-season-roster') {
        core.lockSeasonRoster();
        return;
    }

    if (name === 'transfer-out') {
        core.beginTransfer(action.dataset.playerId);
        return;
    }

    if (name === 'transfer-in') {
        core.completeTransfer(action.dataset.playerId);
        return;
    }

    if (name === 'cancel-transfer') {
        core.cancelTransfer();
        return;
    }

    if (name === 'set-room') {
        core.setForumRoom(action.dataset.room || 'global');
        return;
    }

    if (name === 'clear-forum-search') {
        const search = document.querySelector('[data-action="forum-search"]');
        if (search instanceof HTMLInputElement) {
            search.value = '';
            setForumSearchQuery('');
            search.focus();
        }
        return;
    }

    if (name === 'forum-replies') {
        void core.loadForumReplies(action.dataset.postId);
        return;
    }

    if (name === 'reply-to-author') {
        const post = action.closest('.gdf-forum__post');
        const form = post?.querySelector('.gdf-forum__reply-composer');
        const textarea = form?.querySelector('textarea[name="message"]');
        if (form instanceof HTMLFormElement && textarea instanceof HTMLTextAreaElement) {
            form.dataset.replyToId = action.dataset.replyId || '';
            textarea.value = `@${action.dataset.authorName || 'Manager'} `;
            const counter = form.querySelector('[data-forum-counter]');
            if (counter) counter.textContent = String(textarea.value.length);
            textarea.focus();
        }
        return;
    }

    if (name === 'challenge-manager') {
        const opponentId = action.dataset.userId;
        if (opponentId) {
            core.setCommunityUser(opponentId);
            location.hash = 'challenge';
            void core.createChallenge(opponentId, action.dataset.postId);
        }
        return;
    }

    if (name === 'respond-to-challenge') {
        void core.respondToChallenge(action.dataset.challengeId, action.dataset.decision);
        return;
    }

    if (name === 'respond-to-wager') {
        void core.respondToWager(action.dataset.wagerId, action.dataset.decision);
        return;
    }

    if (name === 'cancel-wager') {
        void core.cancelWager(action.dataset.wagerId);
        return;
    }

    if (name === 'toggle-wallet-balance' || name === 'reveal-wallet-balance') {
        walletBalanceVisible = !walletBalanceVisible;
        syncWalletBalanceDisplay();
        return;
    }

    if (name === 'convert-funded-coins') {
        void core.convertFundedCoins();
        return;
    }

    if (name === 'set-formation') {
        core.setFormation(action.dataset.formation || '3-4-3');
        return;
    }

    if (name === 'set-captain') {
        core.setCaptain(action.dataset.playerId);
        return;
    }

    if (name === 'focus-community-user') {
        core.setCommunityUser(action.dataset.userId, action.dataset.gameweek);
        return;
    }

    if (name === 'focus-manager-lineup') {
        core.setCommunityUser(action.dataset.userId, action.dataset.gameweek);
        return;
    }

    if (name === 'add-wallet') {
        core.addWallet();
        return;
    }

    if (name === 'remove-wallet') {
        core.removeWallet(action.dataset.walletId);
        return;
    }

    if (name === 'clear-chat') {
        core.clearChat();
        return;
    }

    if (name === 'clear-board') {
        core.clearBoard();
        return;
    }

    if (name === 'confirm-lineup') {
        core.confirmLineup();
        return;
    }

    if (name === 'refresh-roster') {
        core.refresh();
        return;
    }

    if (name === 'answer-arcade') {
        core.answerArcadeQuestion(action.dataset.questionId, action.dataset.choiceId);
        return;
    }

    if (name === 'reset-arcade') {
        core.resetArcade();
    }
});

document.addEventListener('submit', async (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !form.matches('[data-action="auth-email-form"]')) return;
    event.preventDefault();

    const creating = authEmailModeValue === 'sign-up';
    authEmailSubmit.disabled = true;
    authEmailMode.disabled = true;
    authPasswordReset.disabled = true;
    authSessionError.hidden = true;
    authSessionStatus.textContent = creating ? 'Creating your account…' : 'Signing in…';
    try {
        const result = await signInWithEmail(authEmail.value, authPassword.value, creating);
        authUser = result.user;
        authPassword.value = '';
        authEmailForm.dataset.open = 'false';
        renderAuthSession();
        await refreshSignedInRoute();
    } catch (error) {
        authSessionStatus.textContent = 'Not signed in';
        authSessionError.textContent = getAuthErrorMessage(error);
        authSessionError.hidden = false;
    } finally {
        authEmailSubmit.disabled = false;
        authEmailMode.disabled = false;
        authPasswordReset.disabled = false;
    }
});

document.addEventListener('input', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) && !(target instanceof HTMLTextAreaElement)) return;

    if (target.matches('[data-action="forum-search"]')) {
        setForumSearchQuery(target.value);
        const clearButton = document.querySelector('[data-action="clear-forum-search"]');
        if (clearButton instanceof HTMLButtonElement) clearButton.hidden = target.value.length === 0;
        return;
    }

    if (target.matches('[data-forum-message]')) {
        const counter = target.closest('form')?.querySelector('[data-forum-counter]');
        if (counter) counter.textContent = String(target.value.length);
        return;
    }

    if (target.matches('[data-action="search-players"]')) {
        core.setQuery(target.value);
        return;
    }

    if (target.matches('[data-action="profile-field"]')) {
        core.updateProfile(target.dataset.field, target.value);
    }
});

document.addEventListener('submit', (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    if (form.matches('[data-action="wager-pool-join"]')) {
        event.preventDefault();
        const stakeMinor = Number(new FormData(form).get('stakeMinor'));
        void core.joinWagerPool(form.dataset.period, stakeMinor);
        return;
    }
    if (form.matches('[data-action="head-to-head-wager"]')) {
        event.preventDefault();
        const formData = new FormData(form);
        void core.createHeadToHeadWager(
            formData.get('opponentId'),
            Number(formData.get('stakeMinor')),
        );
        return;
    }
    if (form.matches('[data-action="forum-form"]')) {
        event.preventDefault();
        const input = form.querySelector('[name="message"]');
        if (!(input instanceof HTMLTextAreaElement)) return;
        const message = input.value;
        const button = form.querySelector('[type="submit"]');
        if (button instanceof HTMLButtonElement) {
            button.disabled = true;
            button.textContent = 'Sending your take…';
        }
        void core.postChat(message).then((posted) => {
            if (posted) return;
            const replacement = document.querySelector('[data-action="forum-form"] [name="message"]');
            if (replacement instanceof HTMLTextAreaElement) {
                replacement.value = message;
                replacement.closest('form')?.querySelector('[data-forum-counter]')?.replaceChildren(String(message.length));
                replacement.focus();
            }
        });
        return;
    }
    if (form.matches('[data-action="forum-reply-form"]')) {
        event.preventDefault();
        const input = form.querySelector('[name="message"]');
        if (!(input instanceof HTMLTextAreaElement)) return;
        const message = input.value;
        const replyToId = form.dataset.replyToId;
        const button = form.querySelector('[type="submit"]');
        if (button instanceof HTMLButtonElement) {
            button.disabled = true;
            button.textContent = 'Sending…';
        }
        void core.replyToPost(form.dataset.postId, message, replyToId).then((posted) => {
            if (posted) return;
            const selector = `[data-action="forum-reply-form"][data-post-id="${CSS.escape(form.dataset.postId || '')}"]`;
            const replacement = document.querySelector(`${selector} [name="message"]`);
            if (replacement instanceof HTMLTextAreaElement) {
                replacement.value = message;
                replacement.closest('form')?.querySelector('[data-forum-counter]')?.replaceChildren(String(message.length));
                replacement.focus();
            }
        });
        return;
    }

    if (form.matches('[data-action="profile-save"]')) {
        event.preventDefault();
        const formData = new FormData(form);
        void core.saveProfile({
            displayName: formData.get('displayName'),
            bio: formData.get('bio'),
            payoutAddress: formData.get('payoutAddress'),
            payoutNetwork: formData.get('payoutNetwork'),
        });
        return;
    }

    if (form.matches('[data-action="withdrawal-request"]')) {
        event.preventDefault();
        const amount = String(new FormData(form).get('amount') || '').trim();
        const amountMinor = /^\d+(?:\.\d{1,2})?$/.test(amount)
            ? Math.round(Number(amount) * 100)
            : 0;
        void core.requestWithdrawal(amountMinor);
    }
});

document.addEventListener('keydown', (event) => {
    const current = event.target;
    if (!(current instanceof HTMLButtonElement) || !current.matches('.gdf-forum__room-tab[role="tab"]')) return;
    const tabs = [...document.querySelectorAll('.gdf-forum__room-tab[role="tab"]')];
    const currentIndex = tabs.indexOf(current);
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabs.length - 1;
    else return;
    event.preventDefault();
    tabs[nextIndex]?.focus();
    tabs[nextIndex]?.click();
});

window.addEventListener('hashchange', render);
window.addEventListener('hashchange', dispatchNavigationTelemetry);
window.addEventListener('popstate', dispatchNavigationTelemetry);
core.onChange(render);
render();
void initializeFantasyAuth()
    .then(async () => {
        authUser = await getFantasyUser();
        if (authUser) dispatchNavigationTelemetry();
        renderAuthSession();
        const authInitializationError = getFantasyAuthInitializationError();
        if (authInitializationError) {
            authSessionError.textContent = getAuthErrorMessage(authInitializationError);
            authSessionError.hidden = false;
        }
        await core.refresh();
        if (getRoute() === 'forum' || getRoute() === 'community') void core.refreshForum();
        if (getRoute() === 'challenge') void core.refreshChallenges();
        subscribeFantasyAuthState((user) => {
            if ((authUser?.uid || null) === (user?.uid || null)) return;
            authUser = user;
            walletBalanceVisible = false;
            authSessionError.textContent = '';
            authSessionError.hidden = true;
            renderAuthSession();
            void refreshSignedInRoute();
        });
    })
    .catch((error) => {
        console.error('Fantasy authentication initialization failed:', error);
        authSessionStatus.textContent = 'Sign-in is unavailable.';
        authSignOutButton.hidden = true;
        authEmailToggle.hidden = true;
        authEmailForm.hidden = true;
        authSessionError.textContent = error instanceof Error ? error.message : String(error);
        authSessionError.hidden = false;
        return core.refresh();
    });
