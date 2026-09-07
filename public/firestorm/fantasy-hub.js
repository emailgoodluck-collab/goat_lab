const DESTINATIONS = [
    ['leaderboard', 'Leaderboard', 'Global top 100 and weekly movement'],
    ['community', 'Community', 'Live shout, tactical chat, manager highlights'],
    ['challenge', 'Head to Head', 'Direct gameweek rivalries'],
    ['draft', 'Fantasy Draft', 'Squad, transfers, formation, captain'],
    ['profile', 'User Profile', 'Identity, wallet routes, personal settings'],
];

export function renderFantasyHubRoute(core) {
    return `
        <section class="fantasy-hub">
            <div class="fantasy-hub__intro">
                <p class="eyebrow">Goal Diggers Fantasy</p>
                <h2>Choose your game space</h2>
                <span>${core.getSelectedPlayers().length}/15 players selected · ${core.getProgressionLabel()}</span>
            </div>
            <div class="fantasy-hub__grid">
                ${DESTINATIONS.map(([route, title, hint], index) => `
                    <button type="button" class="hub-card" data-action="navigate" data-route="${route}">
                        <span>0${index + 1}</span><strong>${title}</strong><em>${hint}</em>
                    </button>
                `).join('')}
            </div>
        </section>
    `;
}
