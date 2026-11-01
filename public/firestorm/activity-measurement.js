import {
    getFantasyIdToken,
    getFantasyUser,
    initializeFantasyAuth,
    subscribeFantasyAuthState,
} from './auth.js?v=20261014-auth-session-race-2';

let currentUser = null;
let lastNavigationLocation = '';

async function dispatchActivityMeasurement(actionType) {
    if (!currentUser) return;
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
            body: JSON.stringify({ eventId: window.crypto.randomUUID(), actionType }),
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok || payload.success !== true) {
            throw new Error(payload.error || `activity_measurement_${response.status}`);
        }
    } catch (error) {
        console.error('Activity measurement failed:', error);
    }
}

function dispatchNavigationMeasurement() {
    const locationKey = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (locationKey === lastNavigationLocation) return;
    lastNavigationLocation = locationKey;
    void dispatchActivityMeasurement('APP_NAVIGATION');
}

document.addEventListener('click', (event) => {
    if (!event.isTrusted || !(event.target instanceof Element)) return;
    if (event.target.closest('a[href^="#"], [data-action="navigate"], button[type="submit"], input, select, textarea')) {
        return;
    }
    const actionType = event.target.closest('[data-track-activity="TEST_ACTION"]')
        ? 'TEST_ACTION'
        : 'UI_INTERACTION';
    void dispatchActivityMeasurement(actionType);
});

document.addEventListener('change', (event) => {
    if (event.isTrusted && event.target instanceof Element
        && event.target.matches('input, select, textarea')) {
        void dispatchActivityMeasurement('UI_INTERACTION');
    }
});

document.addEventListener('submit', (event) => {
    if (event.isTrusted && event.target instanceof HTMLFormElement) {
        void dispatchActivityMeasurement('UI_INTERACTION');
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
