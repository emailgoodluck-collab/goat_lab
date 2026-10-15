import { escapeHtml } from '../ui.js';

const DESTINATIONS = [
    {
        route: 'challenge',
        title: 'Head to Head',
        hint: 'Take on a rival in a direct gameweek matchup.',
        icon: '<path d="M7 4H4v3"/><path d="M4 7a8 8 0 1 1-.4 5"/><path d="M17 20h3v-3"/><path d="M20 17a8 8 0 0 1 .4-5"/><path d="M9 10h6M9 14h6"/>',
    },
    {
        route: 'draft',
        title: 'Fantasy Draft',
        hint: 'Explore players, build your squad, and make transfers.',
        icon: '<path d="M12 3 4.5 7v10L12 21l7.5-4V7L12 3Z"/><path d="m4.5 7 7.5 4 7.5-4M12 11v10"/><path d="m8 5 7.5 4"/>',
    },
    {
        route: 'lineup',
        title: 'Formation & Team Selection',
        hint: 'Set your formation, starting XI, and captain.',
        icon: '<path d="M4 4h16v16H4z"/><path d="M4 9h16M4 15h16M9 4v5m6-5v5M9 15v5m6-5v5"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/>',
    },
    {
        route: 'forum',
        title: 'Forums',
        hint: 'Join match threads and talk with other managers.',
        icon: '<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 9h8M8 12h5"/>',
    },
    {
        route: 'leaderboard',
        title: 'Leaderboard',
        hint: 'See the table and weekly manager movement.',
        icon: '<path d="M5 20V10h4v10M10 20V4h4v16M15 20v-8h4v8"/><path d="M3 20h18"/>',
    },
    {
        route: 'history',
        title: 'FPL History',
        hint: 'Browse archived official player points from completed gameweeks.',
        icon: '<path d="M3 12a9 9 0 1 0 2.64-6.36L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>',
    },
    {
        route: 'profile',
        title: 'Account & Trust',
        hint: 'Manage your profile, identity, and wallet settings.',
        icon: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/><path d="m17 14 1.5 1.5L21 13"/>',
    },
];

export function renderFantasyHubRoute(core) {
    const rosterLocked = Boolean(core.state.rosterLock);
    const selectedCount = core.getSelectedPlayers().length;
    const progress = Math.round((selectedCount / 15) * 100);
    return `
        <section class="fantasy-hub" aria-labelledby="gameSpacesTitle">
            <div class="fantasy-hub__intro">
                <div>
                    <p class="eyebrow">Matchday hub · your season, your call</p>
                    <h2 id="gameSpacesTitle">The next 90 starts here.</h2>
                    <p>Build your squad, shape your team, and make every decision count.</p>
                </div>
                <a class="action-btn" href="#draft" data-route="draft">${rosterLocked ? 'Manage your squad' : 'Enter the squad builder'} <span aria-hidden="true">↗</span></a>
            </div>
            <div class="hub-dashboard">
                <section class="hub-dashboard__spaces" aria-label="Game spaces">
                    <div class="nexus-section-head">
                        <div>
                            <p class="eyebrow">Your game spaces</p>
                            <h3>Choose your next move</h3>
                        </div>
                        <span class="panel-caption">Season 2026/27</span>
                    </div>
                    <div class="fantasy-hub__grid">
                        ${DESTINATIONS.map(({ route, title, hint, icon }, index) => `
                            <a class="hub-card ${route === 'draft' ? 'hub-card--featured' : ''}" href="#${route}" data-route="${route}">
                                <span class="hub-card__index">0${index + 1} <span aria-hidden="true">/</span> GAME SPACE</span>
                                <svg class="hub-card__icon ${route === 'draft' && rosterLocked ? 'hub-card__icon--complete' : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${route === 'draft' && rosterLocked
                                    ? '<path d="M5 12.5 9.5 17 19 7.5"/><circle cx="12" cy="12" r="9"/>'
                                    : icon}</svg>
                                <strong>${escapeHtml(title)}</strong>
                                <em>${escapeHtml(route === 'draft' && rosterLocked ? 'Season squad registered. Manage transfers.' : hint)}</em>
                                <span class="hub-card__open">${route === 'draft' && rosterLocked ? 'Manage squad' : 'Open space'} <span aria-hidden="true">↗</span></span>
                            </a>
                        `).join('')}
                    </div>
                </section>
                <aside class="hub-dashboard__aside" aria-label="Season status">
                    <article class="hub-status-card">
                        <div class="hub-status-card__head">
                            <div>
                                <p class="eyebrow">Season dossier</p>
                                <h3>${rosterLocked ? 'Squad locked in' : 'Build your 15'}</h3>
                            </div>
                            <span class="hub-status-card__signal" aria-label="Season squad status"></span>
                        </div>
                        <div class="hub-status-card__count">
                            <strong>${String(selectedCount).padStart(2, '0')}</strong>
                            <span>/ 15 players</span>
                        </div>
                        <div class="progress-track" role="progressbar" aria-label="Season squad progress" aria-valuemin="0" aria-valuemax="15" aria-valuenow="${selectedCount}">
                            <span class="progress-track__fill" style="width:${progress}%"></span>
                        </div>
                        <div class="hub-status-card__budget">
                            <span>Budget remaining</span>
                            <strong>£${core.getBudgetRemaining().toFixed(1)}m</strong>
                        </div>
                        <a class="hub-status-card__action" href="#${rosterLocked ? 'lineup' : 'draft'}" data-route="${rosterLocked ? 'lineup' : 'draft'}">
                            ${rosterLocked ? 'Set your weekly XI' : 'Continue your draft'} <span aria-hidden="true">→</span>
                        </a>
                    </article>
                    <article class="hub-status-card hub-status-card--tier">
                        <p class="eyebrow">Manager profile</p>
                        <strong>${escapeHtml(core.getProgressionLabel())}</strong>
                        <span>${core.getProgressionPercent()}% to your next tier</span>
                        <div class="progress-track" role="progressbar" aria-label="Manager progression" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${core.getProgressionPercent()}">
                            <span class="progress-track__fill" style="width:${core.getProgressionPercent()}%"></span>
                        </div>
                        <a class="hub-status-card__action" href="#profile" data-route="profile">View account <span aria-hidden="true">→</span></a>
                    </article>
                </aside>
            </div>
        </section>
    `;
}
