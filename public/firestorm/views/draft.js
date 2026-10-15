import { renderNexusRoute } from './nexus.js?v=20261014-guest-draft-3';

export function renderDraftRoute(core) {
    const guestMode = !core.state.authenticated;
    return `
        <section class="draft-stack" aria-labelledby="draftWorkspaceTitle">
            <header class="route-intro">
                <p class="eyebrow">${guestMode ? 'Local guest draft' : 'Fantasy workspace'}</p>
                <h2 id="draftWorkspaceTitle">${guestMode
                    ? core.state.rosterLock ? 'Your local season squad' : 'Build your season squad'
                    : core.state.rosterLock ? 'Your registered season squad' : 'Register your season squad'}</h2>
                <p>${guestMode
                    ? 'Draft, auto-pick, set your formation and lineup, and make transfers without signing in. This guest squad stays on this browser; signing in switches to your separate account-backed squad.'
                    : core.state.rosterLock
                        ? 'Your 15 players are locked for the season. Make replacements through transfers; set formation, starters, and captain separately each gameweek.'
                        : 'Choose or auto-pick 15 players, then confirm to lock your season squad. Formation and weekly starting XI are chosen separately.'}</p>
            </header>
            ${renderNexusRoute(core)}
        </section>
    `;
}