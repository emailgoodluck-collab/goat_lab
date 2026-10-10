import { createFirestormCore } from './core.js?v=20260906-3';
import { initializeFantasyAuth } from './auth.js?v=20260906-3';
import { renderDraftRoute } from './views/draft.js?v=20260906-3';
import { renderForumRoute } from './views/forum.js?v=20260906-3';
import { renderProfileRoute } from './views/profile.js?v=20260906-3';
import { renderFantasyHubRoute } from './views/fantasy-hub.js?v=20260906-3';
import { renderChallengeRoute } from './views/challenge.js?v=20260906-3';
import { renderLeaderboardRoute } from './views/leaderboard.js?v=20260906-3';

const ROUTES = {
    fantasy: renderFantasyHubRoute,
    'fantasy-hub': renderFantasyHubRoute,
    leaderboard: renderLeaderboardRoute,
    challenge: renderChallengeRoute,
    draft: renderDraftRoute,
    community: renderForumRoute,
    forum: renderForumRoute,
    profile: renderProfileRoute,
};

const FANTASY_ROUTES = ['leaderboard', 'forum', 'challenge', 'draft', 'profile'];

const core = createFirestormCore();
const app = document.getElementById('firestormApp');

app.innerHTML = `
    <div class="firestorm-app">
        <header class="firestorm-topbar firestorm-topbar--routed">
            <a class="brand" href="index.html" aria-label="Go back to Goal Diggers Fantasy home">
                <span class="brand-mark">G</span>
                Goal Diggers Fantasy
            </a>

            <div class="topbar-center">
                <div class="status-chip status-chip--live">
                    <span class="dot"></span>
                    Season desk
                </div>
                <div id="routeChip" class="status-chip status-chip--muted">Draft room</div>
                <button id="kycChip" class="status-chip status-chip--muted" type="button" data-action="open-kyc">KYC: locked</button>
            </div>

            <div class="topbar-actions">
                <div class="topbar-metric">
                    <span>Available</span>
                    <strong id="walletDollars">—</strong>
                    <small><span id="walletCoins">75</span> coins</small>
                </div>
                <div class="topbar-metric">
                    <span>Pending withdrawal</span>
                    <strong id="pendingDollars">—</strong>
                    <small><span id="pendingRevenue">18.0</span> coins</small>
                </div>
                <span id="walletStatus" class="wallet-status" role="status">Demo only — no real funds</span>
                <div class="topbar-metric">
                    <span>Selected</span>
                    <strong><span id="selectedCount">0</span>/15</strong>
                </div>
            </div>
        </header>

        <section class="route-shell">
            <div class="route-hero">
                <div>
                    <p id="routeEyebrow" class="eyebrow">Matchday control room</p>
                    <h1 id="routeTitle">Goal Diggers Fantasy</h1>
                    <p id="routeDescription">Use the Goal Diggers Fantasy selector for draft, leaderboard, challenges, and profile.</p>
                </div>
                <div class="route-hero__metrics">
                    <div>
                        <span>Account</span>
                        <strong id="guestChip">guest</strong>
                    </div>
                    <div>
                        <span>Progress</span>
                        <strong id="progressLabel">Fresh profile</strong>
                    </div>
                    <div>
                        <span>Active tier</span>
                        <strong id="activeTierLabel">Tier I</strong>
                    </div>
                </div>
            </div>

            <section class="sector-selector" aria-label="Fantasy selector">
                <a href="#fantasy" class="sector-card" data-sector="fantasy">
                    <span class="sector-card__index">01</span>
                    <strong>Goal Diggers Fantasy</strong>
                    <span>Draft, community, challenges, profile</span>
                </a>
                <a href="#leaderboard" class="sector-card" data-sector="leaderboard">
                    <span class="sector-card__index">02</span>
                    <strong>Manager Table</strong>
                    <span>Active users only</span>
                </a>
            </section>

            <section id="fantasyProgress" class="progress-shell" aria-label="User progression">
                <div class="progress-shell__copy">
                    <div>
                        <p class="eyebrow">User progression</p>
                        <h2>One verified identity, one live path</h2>
                    </div>
                    <div class="progress-shell__stats">
                        <span id="progressStat">0% to next tier</span>
                        <span id="walletStat">0 spendable coins</span>
                    </div>
                </div>
                <div class="progress-track" aria-hidden="true">
                    <span id="progressFill" class="progress-track__fill" style="width: 12%"></span>
                </div>
            </section>

            <nav id="firestormNav" class="route-nav" aria-label="Fantasy navigation">
                ${FANTASY_ROUTES.map((route) => `<a href="#${route}" class="route-nav__link" data-route="${route}">${route}</a>`).join('')}
            </nav>

            <main id="firestormOutlet" class="route-outlet" aria-live="polite"></main>
        </section>
        <footer class="firestorm-footer">
            <span>Goal Diggers Fantasy LLC · Registered Principal Office: 512 Oak Street, Taylor, PA 18517. All rights reserved. For support, contact support@goaldiggersfantasy.com.</span>
            <span class="firestorm-footer__links"><a href="/terms">Terms</a><a href="/privacy">Privacy</a></span>
        </footer>
        <div id="kycDialog" class="dialog-backdrop" hidden>
            <section class="dialog-panel" role="dialog" aria-modal="true" aria-labelledby="kycDialogTitle">
                <button type="button" class="dialog-close" data-action="close-kyc" aria-label="Close verification panel">x</button>
                <p class="eyebrow">Account & withdrawal gate</p>
                <h2 id="kycDialogTitle">Identity verification</h2>
                <p>Start verification to place your account in review. Withdrawals remain locked until a real verification provider confirms your identity.</p>
                <div class="dialog-status"><span>Current status</span><strong id="kycDialogStatus">Verification not started</strong></div>
                <div class="dialog-actions">
                    <button type="button" class="action-btn" data-action="submit-kyc">Start verification</button>
                    <button type="button" class="action-btn action-btn--ghost" data-action="close-kyc">Close</button>
                </div>
            </section>
        </div>
    </div>
`;

const outlet = document.getElementById('firestormOutlet');
const routeChip = document.getElementById('routeChip');
const kycChip = document.getElementById('kycChip');
const routeEyebrow = document.getElementById('routeEyebrow');
const routeTitle = document.getElementById('routeTitle');
const routeDescription = document.getElementById('routeDescription');
const activeTierLabel = document.getElementById('activeTierLabel');
const guestChip = document.getElementById('guestChip');
const walletCoins = document.getElementById('walletCoins');
const walletDollars = document.getElementById('walletDollars');
const pendingRevenue = document.getElementById('pendingRevenue');
const pendingDollars = document.getElementById('pendingDollars');
const progressLabel = document.getElementById('progressLabel');
const progressStat = document.getElementById('progressStat');
const walletStat = document.getElementById('walletStat');
const walletStatus = document.getElementById('walletStatus');
const progressFill = document.getElementById('progressFill');
const selectedCount = document.getElementById('selectedCount');
const navLinks = Array.from(document.querySelectorAll('.route-nav__link'));
const kycDialog = document.getElementById('kycDialog');
const kycDialogStatus = document.getElementById('kycDialogStatus');

function getRoute() {
    const raw = String(location.hash || '#fantasy').replace(/^#/, '');
    return Object.prototype.hasOwnProperty.call(ROUTES, raw) ? raw : 'fantasy';
}

function syncShell(route) {
    const descriptor = core.getRouteDescriptor(route);
    routeChip.textContent = descriptor.title;
    routeEyebrow.textContent = descriptor.eyebrow;
    routeTitle.textContent = descriptor.title;
    routeDescription.textContent = descriptor.description;

    const activePlayer = core.getActivePlayer();
    activeTierLabel.textContent = activePlayer ? activePlayer.stats.tier : 'Novice';
    guestChip.textContent = core.state.guestId;
    walletCoins.textContent = String(core.getWalletBalance().toFixed(0));
    walletDollars.textContent = core.getAvailableEarningsFormatted();
    pendingRevenue.textContent = core.getPendingRevenue().toFixed(1);
    pendingDollars.textContent = core.getPendingWithdrawalFormatted();
    walletStatus.textContent = core.getWalletStatusLabel();
    walletStatus.title = core.getWalletStatusLabel();
    selectedCount.textContent = String(core.getSelectedPlayers().length);
    progressLabel.textContent = core.getProgressionLabel();
    progressStat.textContent = `${core.getProgressionPercent()}% to next tier`;
    walletStat.textContent = core.state.walletStatus === 'demo'
        ? `Demo only · ${core.getWalletBalance().toFixed(0)} coins`
        : core.state.walletStatus === 'ready'
            ? `${core.getAvailableEarningsFormatted()} available · ${core.getWalletBalance().toFixed(0)} coins`
            : core.getWalletStatusLabel();
    progressFill.style.width = `${core.getProgressionPercent()}%`;
    kycChip.textContent = `KYC: ${core.getKycSummary()}`;
    kycDialogStatus.textContent = core.getKycSummary();
    const kycVerified = core.state.account.kycStatus === 'verified';
    const kycPending = core.state.account.kycStatus === 'pending';
    kycChip.classList.toggle('status-chip--live', kycVerified);
    kycChip.classList.toggle('status-chip--muted', !kycVerified);
    kycChip.setAttribute('aria-expanded', String(!kycDialog.hidden));
    kycChip.title = kycPending ? 'Identity review is in progress.' : kycVerified ? 'Verification complete.' : 'Open the identity verification flow.';

    const isFantasy = route === 'fantasy' || FANTASY_ROUTES.includes(route);
    if (isFantasy) routeTitle.textContent = 'Goal Diggers Fantasy';
    document.getElementById('fantasyProgress').hidden = !isFantasy;
    document.getElementById('firestormNav').hidden = !isFantasy;
    document.querySelectorAll('.sector-card').forEach((card) => {
        const active = card.dataset.sector === (route === 'arena' ? 'arena' : 'fantasy');
        card.classList.toggle('is-active', active);
    });

    navLinks.forEach((link) => {
        const active = link.dataset.route === route;
        link.classList.toggle('is-active', active);
        link.setAttribute('aria-current', active ? 'page' : 'false');
    });
}

function render() {
    const route = getRoute();
    const renderer = ROUTES[route] || ROUTES.fantasy;
    syncShell(route);
    outlet.classList.remove('route-outlet--entering');
    outlet.innerHTML = renderer(core);
    requestAnimationFrame(() => outlet.classList.add('route-outlet--entering'));
    document.title = `Goal Diggers Fantasy | ${core.getRouteDescriptor(route).title}`;
}

document.addEventListener('click', (event) => {
    const action = event.target.closest('[data-action]');
    if (!action) return;

    const { action: name } = action.dataset;

    if (name === 'set-filter') {
        core.setFilter(action.dataset.filter || 'all');
        return;
    }

    if (name === 'navigate') {
        location.hash = action.dataset.route || 'fantasy';
        return;
    }

    if (name === 'refresh-wallet') {
        void core.refreshWallet();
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

    if (name === 'set-formation') {
        core.setFormation(action.dataset.formation || '3-4-3');
        return;
    }

    if (name === 'set-captain') {
        core.setCaptain(action.dataset.playerId);
        return;
    }

    if (name === 'focus-community-user') {
        core.setCommunityUser(action.dataset.userId);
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

    if (name === 'refresh-roster') {
        core.refresh();
        return;
    }

    if (name === 'toggle-skip-mode') {
        core.setSkipMode(action.dataset.mode === 'true');
        return;
    }

    if (name === 'claim-revenue') {
        core.claimPendingRevenue();
        return;
    }

    if (name === 'request-withdrawal') {
        core.requestWithdrawal();
        return;
    }

    if (name === 'set-kyc') {
        core.setKycStatus(action.dataset.status || 'not_started');
        return;
    }

    if (name === 'open-kyc') {
        kycDialog.hidden = false;
        return;
    }

    if (name === 'close-kyc') {
        kycDialog.hidden = true;
        return;
    }

    if (name === 'submit-kyc') {
        core.setKycStatus('pending');
        kycDialog.hidden = true;
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('firestorm:kyc-submitted', { detail: { status: 'pending' } }));
        }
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

document.addEventListener('input', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) && !(target instanceof HTMLTextAreaElement)) return;

    if (target.matches('[data-action="search-players"]')) {
        core.setQuery(target.value);
        return;
    }

    if (target.matches('[data-action="wallet-address"]')) {
        core.setWalletAddress(target.value);
        return;
    }

    if (target.matches('[data-action="wallet-field"]')) {
        core.updateWallet(target.dataset.walletId, target.dataset.field, target.value);
        return;
    }

    if (target.matches('[data-action="profile-field"]')) {
        core.updateProfile(target.dataset.field, target.value);
    }
});

document.addEventListener('submit', (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    if (!form.matches('[data-action="forum-form"]')) return;

    event.preventDefault();
    const input = form.querySelector('input[name="message"]');
    if (!(input instanceof HTMLInputElement)) return;

    core.postChat(input.value);
    input.value = '';
});

document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !kycDialog.hidden) {
        kycDialog.hidden = true;
    }
});

window.addEventListener('hashchange', render);
core.onChange(render);
render();
void initializeFantasyAuth()
    .then(() => core.refresh())
    .catch((error) => {
        console.error('Fantasy authentication initialization failed:', error);
        return core.refresh();
    });
window.setInterval(() => {
    core.tickRevenue();
    render();
}, 30000);
