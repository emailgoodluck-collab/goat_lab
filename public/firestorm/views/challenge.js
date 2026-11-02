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

function formatWagerStake(stakeMinor) {
    const amount = Number(stakeMinor);
    if (!Number.isSafeInteger(amount) || amount <= 0) return 'stake not set';
    return `${amount.toLocaleString()} coin-equivalent · $${(amount / 100).toFixed(2)}`;
}

function renderWagerPool({ title, pool, period, authenticated, busy }) {
    if (!pool) {
        return `
            <section class="route-panel">
                <p class="eyebrow">${escapeHtml(title)}</p>
                <p class="forum-empty">The current official period is unavailable.</p>
            </section>
        `;
    }

    const stake = Number.isSafeInteger(Number(pool.stakeMinor)) && Number(pool.stakeMinor) > 0
        ? Number(pool.stakeMinor)
        : '';
    const joined = pool.joined === true;
    const canJoin = authenticated && pool.acceptsEntries === true && !joined && !busy;
    const lockLabel = Number.isFinite(Date.parse(pool.lockAt || ''))
        ? new Date(pool.lockAt).toLocaleString()
        : 'official deadline';
    const entryAction = joined
        ? `<p class="profile-save-status" role="status">Your ${escapeHtml(formatWagerStake(stake))} stake is reserved.</p>`
        : pool.status === 'settled' || pool.status === 'cancelled'
            ? `<p class="panel-caption">This pool is ${escapeHtml(pool.status)}.</p>`
            : `<form class="wager-form" data-action="wager-pool-join" data-period="${escapeHtml(period)}">
                    <label><span>Stake (100 coin-equivalent units = $1.00)</span>
                        <input name="stakeMinor" type="number" min="1" step="1" required
                            ${stake !== '' ? `value="${stake}" readonly` : ''}
                            ${canJoin ? '' : 'disabled'}>
                    </label>
                    <button type="submit" class="action-btn" ${canJoin ? '' : 'disabled'}>
                        ${busy ? 'Processing…' : stake !== '' ? 'Join at fixed stake' : 'Set stake and join'}
                    </button>
               </form>`;

    return `
        <section class="route-panel">
            <div class="route-panel__head">
                <div><p class="eyebrow">${escapeHtml(title)}</p><h3>${escapeHtml(pool.periodLabel || '')}</h3></div>
                <span class="panel-badge">${Number(pool.participantsCount) || 0} / 150 entered</span>
            </div>
            <p class="panel-caption">${stake !== '' ? `Fixed stake: ${escapeHtml(formatWagerStake(stake))}.` : 'The first entrant sets a fixed stake; all later entries must match.'}
                Entry closes ${escapeHtml(lockLabel)}.</p>
            <p class="panel-caption">Pool capacity is 150 entries. Weekly/monthly pools require at least three entries. At settlement, 50% / 30% / 15% goes to the top three and 5% is recorded as enterprise contest revenue. Ties affecting a paid place, or fewer than three entries, refund stakes.</p>
            ${entryAction}
            ${!authenticated ? '<p class="panel-caption">Sign in to enter a wager pool.</p>' : ''}
        </section>
    `;
}

function renderWagerRequest(request, incoming) {
    const actions = incoming && request.status === 'pending'
        ? `<div class="challenge-card__actions">
                <button type="button" class="action-btn" data-action="respond-to-wager"
                    data-wager-id="${escapeHtml(request.id)}" data-decision="accepted">Accept</button>
                <button type="button" class="action-btn action-btn--ghost" data-action="respond-to-wager"
                    data-wager-id="${escapeHtml(request.id)}" data-decision="declined">Decline</button>
           </div>`
        : request.canCancel
            ? `<div class="challenge-card__actions">
                    <button type="button" class="action-btn action-btn--ghost" data-action="cancel-wager"
                        data-wager-id="${escapeHtml(request.id)}">Cancel and refund</button>
               </div>`
            : '';
    const opponent = incoming ? request.creatorName : request.targetName;
    return `
        <article class="challenge-card">
            <div>
                <strong>${escapeHtml(request.kind === 'pool' ? request.periodLabel : opponent || 'Manager')}</strong>
                <span>${escapeHtml(request.status)} · ${escapeHtml(formatWagerStake(request.stakeMinor))}</span>
                ${request.result ? `<span>${escapeHtml(request.result.replaceAll('_', ' '))}</span>` : ''}
            </div>
            ${actions}
        </article>
    `;
}

export function renderChallengeRoute(core) {
    const { incoming, outgoing } = core.state.challengeRequests;
    const { weekly, monthly } = core.state.challengeStandings || {};
    const standingsError = core.state.challengeStandingsError || '';
    const wagers = core.state.wagers || {};
    const incomingWagers = wagers.incoming || [];
    const myWagers = wagers.myWagers || [];
    const authenticated = core.state.authenticated === true;
    const wagerBusy = core.state.wagerBusy === true;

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
                    <div class="route-panel__head"><div><p class="eyebrow">Head-to-head stake</p><h2>Challenge a manager</h2></div></div>
                    <p class="panel-caption">Enter the opponent’s manager ID from their profile. Both managers must confirm a valid starting XI before the gameweek deadline. The winner receives both stakes; a tie, decline, or pre-lock cancellation refunds the reserved stakes.</p>
                    ${core.state.wagerError ? `<p class="forum-error" role="alert">${escapeHtml(core.state.wagerError)}</p>` : ''}
                    ${core.state.wagerMessage ? `<p class="profile-save-status" role="status">${escapeHtml(core.state.wagerMessage)}</p>` : ''}
                    <form class="wager-form" data-action="head-to-head-wager">
                        <label><span>Opponent manager ID</span>
                            <input name="opponentId" type="text" minlength="1" maxlength="128" required ${authenticated && !wagerBusy ? '' : 'disabled'}>
                        </label>
                        <label><span>Stake (100 coin-equivalent units = $1.00)</span>
                            <input name="stakeMinor" type="number" min="1" step="1" required ${authenticated && !wagerBusy ? '' : 'disabled'}>
                        </label>
                        <button type="submit" class="action-btn" ${authenticated && !wagerBusy ? '' : 'disabled'}>
                            ${wagerBusy ? 'Processing…' : 'Send wager challenge'}
                        </button>
                    </form>
                    ${!authenticated ? '<p class="panel-caption">Sign in to create or accept a wager.</p>' : ''}
                </section>
                ${renderWagerPool({
                    title: 'Weekly wager pool',
                    pool: wagers.weeklyPool,
                    period: 'weekly',
                    authenticated,
                    busy: wagerBusy,
                })}
                ${renderWagerPool({
                    title: 'Monthly wager pool',
                    pool: wagers.monthlyPool,
                    period: 'monthly',
                    authenticated,
                    busy: wagerBusy,
                })}
            </div>

            <div class="route-stack">
                <section class="route-panel">
                    <div class="route-panel__head"><div><p class="eyebrow">Wager invitations</p><h2>Incoming</h2></div><span class="panel-badge">${incomingWagers.length}</span></div>
                    <div class="challenge-list">
                        ${incomingWagers.length ? incomingWagers.map((request) => renderWagerRequest(request, true)).join('') : '<p class="forum-empty">No incoming wager invitations.</p>'}
                    </div>
                </section>
                <section class="route-panel">
                    <div class="route-panel__head"><div><p class="eyebrow">Wager history</p><h2>Your wagers</h2></div><span class="panel-badge">${myWagers.length}</span></div>
                    <div class="challenge-list">
                        ${myWagers.length ? myWagers.map((request) => renderWagerRequest(request, false)).join('') : '<p class="forum-empty">No wagers entered.</p>'}
                    </div>
                </section>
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
