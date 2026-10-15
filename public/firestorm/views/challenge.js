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

export function renderChallengeRoute(core) {
    const { incoming, outgoing } = core.state.challengeRequests;
    return `
        <section class="challenge-stage">
            <div class="route-panel challenge-stage__intro">
                <p class="eyebrow">Head to head</p>
                <h2>Manager challenges</h2>
                <p class="challenge-stage__copy">Send and answer rivalry invitations from community threads.</p>
                ${core.state.challengeError ? `<p class="forum-error" role="alert">${escapeHtml(core.state.challengeError)}</p>` : ''}
            </div>
            <div class="route-stack">
                <section class="route-panel">
                    <div class="route-panel__head"><div><p class="eyebrow">Your inbox</p><h2>Incoming</h2></div></div>
                    <div class="challenge-list">
                        ${incoming.length ? incoming.map((request) => renderRequest(request, true)).join('') : '<p class="forum-empty">No incoming challenges.</p>'}
                    </div>
                </section>
                <section class="route-panel">
                    <div class="route-panel__head"><div><p class="eyebrow">Sent by you</p><h2>Outgoing</h2></div></div>
                    <div class="challenge-list">
                        ${outgoing.length ? outgoing.map((request) => renderRequest(request, false)).join('') : '<p class="forum-empty">No outgoing challenges.</p>'}
                    </div>
                </section>
            </div>
        </section>
    `;
}
