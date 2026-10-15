import { escapeHtml } from '../ui.js';

export function renderLeaderboardRoute(core) {
    const leaders = core.getCommunityLeaderboard(100);
    if (!leaders.length) {
        return `
            <section class="route-grid route-grid--leaderboard">
                <article class="route-panel route-panel--wide">
                    <div class="route-panel__head">
                        <div>
                            <p class="eyebrow">Platform table</p>
                            <h2>Top 100 managers</h2>
                        </div>
                        <span class="panel-badge">${escapeHtml(core.state.leaderboardGameweekName || 'Gameweek')}</span>
                    </div>
                    ${core.state.leaderboardError
                        ? `<div class="empty-state" role="alert">Manager standings could not be loaded: ${escapeHtml(core.state.leaderboardError)}</div>`
                        : '<div class="empty-state">No confirmed lineups have scored for this gameweek yet.</div>'}
                </article>
            </section>
        `;
    }

    const featured = leaders.find((user) => user.id === core.state.communityUserId) || leaders[0];

    return `
        <section class="route-grid route-grid--leaderboard">
            <article class="route-panel route-panel--wide">
                <div class="route-panel__head">
                    <div>
                        <p class="eyebrow">Platform table</p>
                        <h2>Top 100 managers</h2>
                    </div>
                    <span class="panel-badge">${escapeHtml(core.state.leaderboardGameweekName || 'Gameweek')}</span>
                </div>
                <p class="panel-caption">Score is the confirmed starting XI from official FPL gameweek points, with the captain counted twice. Bench substitutions are not included.</p>

                <div class="table-board">
                    ${leaders.map((user, index) => `
                        <button type="button" class="table-row ${user.id === featured?.id ? 'is-selected' : ''}" data-action="focus-community-user" data-user-id="${escapeHtml(user.id)}">
                            <span class="table-row__rank">#${index + 1}</span>
                            <span class="table-row__player">
                                <strong>${escapeHtml(user.name)}</strong>
                                <span>${user.weeklyPoints} gameweek points</span>
                            </span>
                            <span class="table-row__meta">
                                <span>${user.points} total</span>
                                <span>${'★'.repeat(user.stars)}${'☆'.repeat(10 - user.stars)}</span>
                            </span>
                        </button>
                    `).join('')}
                </div>
            </article>

            <aside class="route-stack">
                <article class="route-panel">
                    <div class="route-panel__head">
                        <div>
                            <p class="eyebrow">Manager highlight</p>
                            <h2>Selected manager</h2>
                        </div>
                    </div>
                    <div class="summary-card">
                        <div class="summary-card__avatar">${escapeHtml(featured.name.slice(0, 2).toUpperCase())}</div>
                        <div><strong>${escapeHtml(featured.name)}</strong><span>Ranked manager</span></div>
                    </div>
                    <div class="metric-grid">
                        <div><span>Global points</span><strong>${featured.points}</strong></div>
                        <div><span>This week</span><strong>${featured.weeklyPoints}</strong></div>
                        <div><span>Progress</span><strong>${featured.stars}/10</strong></div>
                    </div>
                </article>
            </aside>
        </section>
    `;
}
