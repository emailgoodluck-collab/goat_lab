const DESTINATIONS = [
    ['challenge', 'Head to Head', 'Direct gameweek rivalries'],
    ['draft', 'Fantasy Draft', 'Squad, transfers, formation, captain'],
    ['community', 'Community / Forums', 'Public rooms, match threads, manager chat'],
    ['leaderboard', 'Leaderboard', 'Global top 100 and weekly movement'],
];

export function renderFantasyHubRoute(core) {
    return `
        <section class="fantasy-hub">
            <div class="fantasy-hub__intro">
                <p class="eyebrow">Goal Diggers Fantasy</p>
                <h2>Choose your game space</h2>
                <span>${core.getSelectedPlayers().length}/15 players selected · ${core.getProgressionLabel()} · season 2026/27</span>
            </div>
            <div class="fantasy-hub__grid">
                ${DESTINATIONS.map(([route, title, hint], index) => `
                    <button type="button" class="hub-card" data-action="navigate" data-route="${route}">
                        <span>0${index + 1}</span><strong>${title}</strong><em>${hint}</em>
                    </button>
                `).join('')}
            </div>
            <div class="fantasy-hub__account">
                <span>Account control</span>
                <button type="button" class="account-link" data-action="navigate" data-route="profile">Open profile, KYC, and wallet</button>
            </div>
        </section>
    `;
}
