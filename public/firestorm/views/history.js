import { escapeHtml } from '../ui.js';
import { renderManagerLineup } from './manager-lineup.js?v=20261028-manager-lineup-1';

export function renderHistoryRoute(core) {
    const {
        archiveGameweeks,
        archiveSelectedGameweek,
        archiveScores,
        archiveManagers = [],
        archiveManagerError = '',
        archiveError,
        archiveLoading,
    } = core.state;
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
                <p class="panel-caption">Manager scores use the confirmed starting XI saved for that numbered gameweek, with the captain counted twice. Cumulative points include only gameweeks with a complete saved lineup and official score archive.</p>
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
                <div class="route-panel__head history-manager-heading">
                    <div>
                        <p class="eyebrow">Manager performance</p>
                        <h2>${selected ? escapeHtml(selected.gameweekName) : 'Gameweek standings'}</h2>
                    </div>
                    ${archiveManagers.length
                        ? `<span class="panel-badge">${archiveManagers.length} managers</span>`
                        : ''}
                </div>
                ${archiveManagerError
                    ? `<div class="empty-state" role="alert">Manager performance could not be loaded: ${escapeHtml(archiveManagerError)}</div>`
                    : ''}
                ${!archiveLoading && !archiveManagerError && archiveManagers.length ? `
                    <div class="table-board">
                        ${[...archiveManagers]
                            .sort((left, right) => left.managerRank - right.managerRank || right.weeklyPoints - left.weeklyPoints)
                            .map((manager) => `
                                <button type="button"
                                    class="table-row ${manager.userId === core.state.managerLineupUserId ? 'is-selected' : ''}"
                                    data-action="focus-manager-lineup"
                                    data-user-id="${escapeHtml(manager.userId)}"
                                    data-gameweek="${archiveSelectedGameweek}">
                                    <span class="table-row__rank">#${manager.managerRank}</span>
                                    <span class="table-row__player">
                                        <strong>${escapeHtml(manager.name || 'Manager')}</strong>
                                        <span>${manager.weeklyPoints} points this gameweek · View saved formation</span>
                                    </span>
                                    <span class="table-row__meta"><strong>${manager.cumulativePoints} cumulative</strong></span>
                                </button>
                            `).join('')}
                    </div>
                ` : ''}
                ${Boolean(archiveSelectedGameweek)
                    && core.state.managerLineupGameweek === archiveSelectedGameweek
                    ? renderManagerLineup(core.state)
                    : ''}
                ${!archiveLoading && !archiveManagerError && !archiveManagers.length
                    ? '<div class="empty-state">No manager scores are available for this gameweek.</div>'
                    : ''}
            </article>
        </section>
    `;
}
