import { escapeHtml } from '../ui.js';

export function renderHistoryRoute(core) {
    const { archiveGameweeks, archiveSelectedGameweek, archiveScores, archiveError, archiveLoading } = core.state;
    const selected = archiveGameweeks.find((item) => item.gameweek === archiveSelectedGameweek);
    const scores = [...archiveScores].sort((left, right) => right.totalPoints - left.totalPoints
        || left.fplPlayerId - right.fplPlayerId);

    return `
        <section class="route-grid route-grid--leaderboard">
            <article class="route-panel route-panel--wide">
                <div class="route-panel__head">
                    <div>
                        <p class="eyebrow">Official FPL archive</p>
                        <h2>Completed gameweek scores</h2>
                    </div>
                    ${selected ? `<span class="panel-badge">${escapeHtml(selected.gameweekName)}</span>` : ''}
                </div>
                <p class="panel-caption">Official player points only. This archive does not contain historical Goal Diggers lineups, manager standings, challenges, or wagers.</p>
                ${archiveGameweeks.length ? `
                    <div class="history-gameweeks" aria-label="Choose a gameweek">
                        ${archiveGameweeks.map((week) => `
                            <button type="button"
                                class="panel-badge history-gameweek ${week.gameweek === archiveSelectedGameweek ? 'is-selected' : ''}"
                                data-action="select-history-gameweek"
                                data-gameweek="${week.gameweek}"
                                aria-pressed="${week.gameweek === archiveSelectedGameweek}">
                                ${escapeHtml(week.gameweekName)} <span>${week.playerCount} players</span>
                            </button>
                        `).join('')}
                    </div>
                ` : ''}
                ${archiveLoading ? '<div class="empty-state" role="status">Loading official scores...</div>' : ''}
                ${archiveError ? `<div class="empty-state" role="alert">History could not be loaded: ${escapeHtml(archiveError)}</div>` : ''}
                ${!archiveLoading && !archiveError && !archiveGameweeks.length
                    ? '<div class="empty-state">No completed gameweek scores are archived yet.</div>'
                    : ''}
                ${!archiveLoading && !archiveError && scores.length ? `
                    <div class="table-board">
                        ${scores.map((score, index) => `
                            <div class="table-row">
                                <span class="table-row__rank">#${index + 1}</span>
                                <span class="table-row__player">
                                    <strong>FPL player ${score.fplPlayerId}</strong>
                                    <span>Official gameweek points</span>
                                </span>
                                <span class="table-row__meta"><strong>${score.totalPoints}</strong></span>
                            </div>
                        `).join('')}
                    </div>
                ` : ''}
            </article>
        </section>
    `;
}
