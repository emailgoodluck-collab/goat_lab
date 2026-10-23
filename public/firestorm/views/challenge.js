import { escapeHtml } from '../ui.js';

function renderRequest(request, incoming) {
    const managerName = incoming ? request.challengerName : request.targetName || 'Manager';
    const score = request.score;
    const scoreSummary = score
        ? score.challengerPoints === null || score.targetPoints === null
            ? `${score.gameweekName}: waiting for both confirmed scores`
            : `${score.gameweekName}: ${score.challengerPoints} – ${score.targetPoints} · ${score.result === 'live' ? 'Live' : score.result === 'draw' ? 'Draw' : score.result === (incoming ? 'lost' : 'won') ? 'You won' : 'You lost'}`
        : request.scoreStatus === 'lineup_snapshot_unavailable'
            ? 'Result unavailable for this older challenge.'
            : request.scoreStatus
                ? 'Official result is temporarily unavailable.'
                : '';
    const actions = incoming && request.status === 'pending'
        ? `<div class="challenge-card__actions">
                <button type="button" class="action-btn" data-action="respond-to-challenge"
                    data-challenge-id="${escapeHtml(request.id)}" data-decision="accepted">Accept</button>
                <button type="button" class="action-btn action-btn--ghost" data-action="respond-to-challenge"
                    data-challenge-id="${escapeHtml(request.id)}" data-decision="declined">Decline</button>
           </div>`
        : '';
    return `
        <article class="challenge-card">
            <div>
                <strong>${escapeHtml(managerName || 'Manager')}</strong>
                <span>${escapeHtml(request.status || 'pending')} · ${escapeHtml(new Date(request.createdAt).toLocaleDateString())}</span>
                ${scoreSummary ? `<span>${escapeHtml(scoreSummary)}</span>` : ''}
            </div>
            ${actions}
        </article>
    `;
}

function renderCompetitionLobby({ title, period, rankings, pointsLabel, pointsFor, entryCountLabel, emptyMessage, error }) {
    const standings = rankings?.length
        ? `<div class="table-board">
                ${rankings.map((manager) => `
                    <div class="table-row">
                        <span class="table-row__rank">#${Number(manager.managerRank)}</span>
                        <span class="table-row__player">
                            <strong>${escapeHtml(manager.name || 'Manager')}</strong>
                            <span>${escapeHtml(entryCountLabel(manager))}</span>
                        </span>
                        <span class="table-row__meta"><strong>${Number(pointsFor(manager))} ${escapeHtml(pointsLabel)}</strong></span>
                    </div>
                `).join('')}
           </div>`
        : `<p class="forum-empty">${escapeHtml(emptyMessage)}</p>`;
    const status = error
        ? `<p class="forum-error" role="alert">Standings could not be loaded: ${escapeHtml(error)}</p>`
        : rankings
            ? standings
            : '<p class="forum-empty" role="status">Loading official standings…</p>';

    return `
        <section class="route-panel">
            <div class="route-panel__head">
                <div>
                    <p class="eyebrow">Competition lobby</p>
                    <h2>${escapeHtml(title)}</h2>
                </div>
                ${rankings ? `<span class="panel-badge">${rankings.length} managers</span>` : ''}
            </div>
            ${period ? `<p class="challenge-stage__copy">${escapeHtml(period)}</p>` : ''}
            ${status}
        </section>
    `;
}

export function renderChallengeRoute(core) {
    const { incoming, outgoing } = core.state.challengeRequests;
    const { weekly, monthly } = core.state.challengeStandings || {};
    const standingsError = core.state.challengeStandingsError || '';

    return `
        <section class="challenge-stage">
            <div class="route-panel challenge-stage__intro">
                <p class="eyebrow">Head to head</p>
                <h2>Manager Challenges</h2>
                <p class="challenge-stage__copy">Challenge opponents directly, manage your incoming notifications, and hop into the weekly or monthly lobbies without leaving the matchday flow.</p>
                ${core.state.challengeError ? `<p class="forum-error" role="alert">${escapeHtml(core.state.challengeError)}</p>` : ''}
            </div>

            <div class="route-stack">
                ${renderCompetitionLobby({
                    title: 'Weekly challenge',
                    period: weekly
                        ? `${weekly.gameweekName} · ${weekly.isFinal ? 'Final standings' : 'Live standings'} · Confirmed manager lineups`
                        : '',
                    rankings: weekly?.rankings,
                    pointsLabel: 'points',
                    pointsFor: (manager) => manager.weeklyPoints,
                    entryCountLabel: () => 'This gameweek',
                    emptyMessage: 'No confirmed manager lineups have scored in this gameweek yet.',
                    error: standingsError,
                })}
                ${renderCompetitionLobby({
                    title: 'Monthly challenge',
                    period: monthly
                        ? `${monthly.periodLabel} · ${monthly.gameweeks.length} scored gameweeks · Confirmed manager lineups`
                        : '',
                    rankings: monthly?.rankings,
                    pointsLabel: 'points',
                    pointsFor: (manager) => manager.totalPoints,
                    entryCountLabel: (manager) => `${manager.gameweeksPlayed} gameweeks scored`,
                    emptyMessage: 'No archived manager scores are recorded for this calendar month yet.',
                    error: standingsError,
                })}
            </div>

            <div class="route-stack">
                <section class="route-panel">
                    <div class="route-panel__head"><div><p class="eyebrow">Your inbox</p><h2>Incoming challenge messages</h2></div><span class="panel-badge">${incoming.length}</span></div>
                    <div class="challenge-list">
                        ${incoming.length ? incoming.map((request) => renderRequest(request, true)).join('') : '<p class="forum-empty">No incoming challenges.</p>'}
                    </div>
                </section>
                <section class="route-panel">
                    <div class="route-panel__head"><div><p class="eyebrow">Sent by you</p><h2>Outgoing</h2></div><span class="panel-badge">${outgoing.length}</span></div>
                    <div class="challenge-list">
                        ${outgoing.length ? outgoing.map((request) => renderRequest(request, false)).join('') : '<p class="forum-empty">No outgoing challenges.</p>'}
                    </div>
                </section>
            </div>
        </section>
    `;
}
