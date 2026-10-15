import { escapeHtml } from '../ui.js';

const FILTERS = ['all', 'GK', 'DEF', 'MID', 'FW'];

export function renderNexusRoute(core) {
    const player = core.getActivePlayer();
    const filteredPlayers = core.getFilteredPlayers();

    const radar = core.renderRadarPanel(player);
    const transferOut = core.state.transferOutId;
    const budgetRemaining = core.getBudgetRemaining();
    const selected = core.getSelectedPlayers();
    const rosterLocked = Boolean(core.state.rosterLock);
    const canLockRoster = core.canLockSeasonRoster();
    const transferCandidates = transferOut
        ? filteredPlayers.filter((candidate) =>
            candidate.id !== transferOut
            && !core.state.selectedIds.has(candidate.id)
            && !candidate.draftedBy)
        : filteredPlayers;

    return `
        <section class="route-grid route-grid--nexus">
            <article class="route-panel route-panel--wide">
                <div class="route-panel__head">
                    <div>
                        <p class="eyebrow">Draft layer</p>
                        <h2>${rosterLocked
                            ? core.state.authenticated ? 'Season squad registered' : 'Local squad ready'
                            : 'Build your season squad'}</h2>
                    </div>
                    <span class="panel-badge ${rosterLocked ? 'panel-badge--alt' : ''}">${rosterLocked
                        ? core.state.authenticated ? '15 players locked' : '15 players saved locally'
                        : core.state.authenticated ? 'Squad registration' : 'Local guest squad'}</span>
                </div>

                <div class="draft-controls">
                    <div class="draft-summary">
                        <span class="panel-caption">${rosterLocked
                            ? `Season ${escapeHtml(core.state.rosterLock.seasonKey)} · ${core.state.authenticated ? 'registration complete' : 'saved in this browser'}`
                            : core.state.authenticated ? 'Season squad · 15 players' : 'Guest squad · saved in this browser'}</span>
                        <strong>${selected.length}/15 players ${rosterLocked ? 'registered' : 'selected'}</strong>
                        <span class="panel-caption">£${budgetRemaining.toFixed(1)}m of £${core.getSquadBudget().toFixed(1)}m remaining</span>
                    </div>
                    ${rosterLocked
                        ? '<a class="action-btn" href="#lineup" data-route="lineup">Manage weekly formation & XI</a>'
                        : `<div class="roster-actions">
                            <button type="button" class="action-btn action-btn--ghost" data-action="auto-pick-squad" ${core.state.autoPicking || core.state.rosterLockSaving || core.state.loading || !core.state.players.length ? 'disabled' : ''}>${core.state.autoPicking ? 'Building squad...' : core.state.autoPickUsed ? 'Generate a different squad' : 'Auto-pick 15 players'}</button>
                            <button type="button" class="action-btn" data-action="lock-season-roster" ${core.state.rosterLockSaving || core.state.autoPicking || !canLockRoster ? 'disabled' : ''}>${core.state.rosterLockSaving ? 'Locking squad...' : core.state.authenticated ? 'Confirm & lock season squad' : 'Lock local squad'}</button>
                        </div>`}
                </div>
                ${core.state.rosterActionError ? `<p class="forum-error" role="alert">${escapeHtml(core.state.rosterActionError)}</p>` : ''}
                ${rosterLocked
                    ? `<p class="panel-caption" role="status">Locked on ${escapeHtml(new Date(core.state.rosterLock.confirmedAt).toLocaleDateString())}${core.state.authenticated ? '' : ' in this browser'}. Transfers remain available here; formation and weekly picks are separate.</p>`
                    : `<p class="panel-caption" role="status">${selected.length < 15
                        ? `Choose ${15 - selected.length} more player${selected.length === 14 ? '' : 's'}, or use auto-pick.`
                        : canLockRoster
                            ? 'Your 15-player squad is ready. Confirm to register it for the season.'
                            : 'Check your position, club, and £200m limits before confirming.'}</p>`}
                ${core.state.loading ? '<p class="panel-caption" role="status">Loading the player list. The service may take a moment to wake.</p>' : ''}
                ${core.state.error ? `<p class="panel-caption" role="alert">Draft data is unavailable: ${escapeHtml(core.state.error)}. Saved squads are unchanged.</p>` : ''}

                <div class="transfer-bar ${transferOut ? 'is-active' : ''}">
                    <div>
                        <p class="eyebrow">Transfer market</p>
                            <strong>${transferOut ? 'Choose a replacement player' : 'Manage your squad transfers'}</strong>
                            <span>${transferOut
                                ? 'The search and position filters show available replacements only.'
                                : `${core.state.game.freeTransfers} free transfer${core.state.game.freeTransfers === 1 ? '' : 's'} remaining · ${core.state.game.transferHits} transfer hit${core.state.game.transferHits === 1 ? '' : 's'}${core.state.authenticated ? '' : ' · saved locally'}`}</span>
                    </div>
                    ${transferOut ? '<button type="button" class="action-btn action-btn--ghost" data-action="cancel-transfer">Cancel transfer</button>' : ''}
                </div>

                <div class="tool-row">
                    <input type="search" class="route-search" placeholder="${transferOut ? 'Search available replacement players' : 'Search players, clubs, or traits'}" value="${escapeHtml(core.state.query)}" data-action="search-players">
                    <div class="filter-row">
                        ${FILTERS.map((filter) => `
                            <button type="button" class="filter-btn ${filter === core.state.filter ? 'is-active' : ''}" data-action="set-filter" data-filter="${escapeHtml(filter)}">${escapeHtml(filter)}</button>
                        `).join('')}
                    </div>
                </div>

                <div class="nexus-layout">
                    <section class="nexus-column">
                        <div class="nexus-section-head">
                            <p class="eyebrow">Player cards</p>
                            <span class="panel-caption">${transferOut
                                ? `${transferCandidates.length} available replacements`
                                : `${filteredPlayers.length} of ${core.state.players.length} EPL players`}</span>
                        </div>
                        <div class="card-grid">
                            ${transferOut && !transferCandidates.length
                                ? '<p class="empty-state">No available replacement players match this search. Clear the search or choose another position.</p>'
                                : transferCandidates.map((candidate) => core.renderPlayerCard(candidate, {
                                active: candidate.id === player?.id,
                                selected: core.state.selectedIds.has(candidate.id),
                                locked: Boolean(candidate.draftedBy) && candidate.draftedBy !== core.state.guestId,
                                transferOut: candidate.id === transferOut,
                                transferTarget: Boolean(transferOut),
                                canSelect: !rosterLocked,
                                canTransfer: rosterLocked,
                            })).join('')}
                        </div>
                    </section>

                    <aside class="nexus-column nexus-column--aside">
                        <article class="route-panel route-panel--nested">
                            <div class="route-panel__head">
                                <div>
                                    <p class="eyebrow">Growth radar</p>
                                    <h2>Shot progression engine</h2>
                                </div>
                                <span class="panel-badge panel-badge--alt">${player ? player.stats.tier : 'Tier I'}</span>
                            </div>
                            <div class="radar-shell">
                                ${radar.svg}
                                <div class="radar-ring">
                                    <svg viewBox="0 0 160 160" aria-hidden="true">
                                        <circle class="ring-base" cx="80" cy="80" r="60"></circle>
                                        <circle class="ring-fill" cx="80" cy="80" r="60" style="stroke-dasharray:${radar.ringCircumference};stroke-dashoffset:${radar.durabilityOffset}"></circle>
                                    </svg>
                                </div>
                            </div>
                            <div class="radar-stats">
                                ${Object.entries(radar.stats).filter(([key]) => ['ovr', 'pace', 'agility', 'shooting', 'durability', 'tactical'].includes(key)).map(([key, value]) => `
                                    <div class="radar-stat">
                                        <span>${escapeHtml(key)}</span>
                                        <strong>${value}</strong>
                                    </div>
                                `).join('')}
                            </div>
                        </article>

                        <article class="route-panel route-panel--nested roster-state-card">
                            <p class="eyebrow">${rosterLocked ? 'Season registration' : 'Your next step'}</p>
                            <h2>${rosterLocked ? 'Squad is locked in' : 'Pick 15 for the season'}</h2>
                            <p class="panel-caption">${rosterLocked
                                ? 'Transfers are for replacing players. Formation, starters, and captain are selected separately for each gameweek.'
                                : 'Auto-pick fills the required positions and respects the budget and club limits. Regenerate any time before locking.'}</p>
                            ${rosterLocked
                                ? '<a class="action-btn" href="#lineup" data-route="lineup">Go to Team Selection</a>'
                                : `<p class="panel-caption">${core.state.authenticated
                                    ? 'You can adjust your selections until you lock your season squad.'
                                    : 'Guest picks stay in this browser. Sign in above to use your separate account-backed squad.'}</p>`}
                        </article>
                    </aside>
                </div>
            </article>
        </section>
    `;
}
