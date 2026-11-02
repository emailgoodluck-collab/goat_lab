import {
    getFantasyIdToken,
    getFantasyUser,
    initializeFantasyAuth,
    subscribeFantasyAuthState,
} from './auth.js?v=20261014-auth-session-race-2';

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

let currentUser = null;
let lastNavigationLocation = '';
let latestCoins = null;

function refreshVisibleCoinBalance() {
    if (!Number.isSafeInteger(latestCoins) || latestCoins < 0) return;
    const formattedCoins = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(latestCoins);
    document.querySelectorAll('[data-coin-balance]').forEach((element) => {
        if (!(element instanceof HTMLElement)) return;
        if (element.textContent?.trim() !== '••••') {
            element.textContent = formattedCoins;
        }
        if (element.classList.contains('claimed-balance__value')) {
            element.dataset.value = formattedCoins;
        }
    });
}

async function dispatchActivityCredit(actionType) {
    if (!currentUser) return;
    if (!window.crypto?.randomUUID) {
        console.error('Activity credit was not recorded: secure event IDs are unavailable.');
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
            body: JSON.stringify({ eventId: window.crypto.randomUUID(), actionType }),
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok || payload.success !== true) {
            throw new Error(payload.error || `activity_credit_${response.status}`);
        }
        const coins = payload.activity?.coins;
        if (!Number.isSafeInteger(coins) || coins < 0) {
            throw new Error('activity_credit_response_invalid');
        }
        latestCoins = coins;
        refreshVisibleCoinBalance();
    } catch (error) {
        console.error('Activity coin credit failed:', error);
    }
}

function dispatchNavigationMeasurement() {
    const locationKey = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (locationKey === lastNavigationLocation) return;
    lastNavigationLocation = locationKey;
    void dispatchActivityCredit('APP_NAVIGATION');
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
    void dispatchActivityCredit(actionType);
});

document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)
        || !event.target.closest('[data-action="toggle-wallet-balance"], [data-action="reveal-wallet-balance"]')) {
        return;
    }
    queueMicrotask(refreshVisibleCoinBalance);
});

document.addEventListener('change', (event) => {
    if (event.isTrusted && event.target instanceof Element
        && event.target.matches('input, select, textarea')) {
        void dispatchActivityCredit('UI_INTERACTION');
    }
});

document.addEventListener('submit', (event) => {
    if (event.isTrusted && event.target instanceof HTMLFormElement) {
        void dispatchActivityCredit('UI_INTERACTION');
    }
});

window.addEventListener('hashchange', dispatchNavigationMeasurement);
window.addEventListener('popstate', dispatchNavigationMeasurement);

void initializeFantasyAuth()
    .then(async () => {
        currentUser = await getFantasyUser();
        if (currentUser) dispatchNavigationMeasurement();
        subscribeFantasyAuthState((user) => {
            const changed = currentUser?.uid !== user?.uid;
            currentUser = user;
            if (changed && user) dispatchNavigationMeasurement();
        });
    })
    .catch((error) => console.error('Activity measurement auth initialization failed:', error));
