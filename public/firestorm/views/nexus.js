import { escapeHtml } from '../ui.js';

const FILTERS = ['all', 'GK', 'DEF', 'MID', 'FW'];

export function renderNexusRoute(core) {
    const player = core.getActivePlayer();
    const filteredPlayers = core.getFilteredPlayers();
    const topDeck = filteredPlayers;
    const radar = core.renderRadarPanel(player);
    const starters = core.getStartingPlayers();
    const transferOut = core.state.transferOutId;
    const budgetRemaining = core.getBudgetRemaining();
    const formations = ['3-4-3', '3-5-2', '4-4-2', '4-5-1', '4-3-3', '5-3-2', '5-4-1'];

    return `
        <section class="route-grid route-grid--nexus">
            <article class="route-panel route-panel--wide">
                <div class="route-panel__head">
                    <div>
                        <p class="eyebrow">Draft layer</p>
                        <h2>Squad control</h2>
                    </div>
                    <span class="panel-badge">Draft board</span>
                </div>

                <div class="draft-controls">
                    <div class="draft-summary">
                        <span class="panel-caption">Season ruleset</span>
                        <strong>${core.getSelectedPlayers().length}/15 squad · ${starters.length}/11 starting</strong>
                        <span class="panel-caption">£${budgetRemaining.toFixed(1)}m of £${core.getSquadBudget().toFixed(1)}m remaining</span>
                    </div>
                    <div class="filter-row" aria-label="Formation">
                        ${formations.map((formation) => `<button type="button" class="filter-btn ${formation === core.state.game.formation ? 'is-active' : ''}" data-action="set-formation" data-formation="${formation}">${formation}</button>`).join('')}
                    </div>
                </div>

                <div class="transfer-bar ${transferOut ? 'is-active' : ''}">
                    <div>
                        <p class="eyebrow">Transfer market</p>
                        <strong>${transferOut ? 'Choose a replacement player' : 'Manage your squad transfers'}</strong>
                        <span>${transferOut ? 'Your outgoing player is highlighted. Select Transfer in on an available player.' : `${core.state.game.freeTransfers} free transfer${core.state.game.freeTransfers === 1 ? '' : 's'} remaining · ${core.state.game.transferHits} transfer hit${core.state.game.transferHits === 1 ? '' : 's'}`}</span>
                    </div>
                    ${transferOut ? '<button type="button" class="action-btn action-btn--ghost" data-action="cancel-transfer">Cancel transfer</button>' : ''}
                </div>

                <div class="tool-row">
                    <input type="search" class="route-search" placeholder="Search players, clubs, or traits" value="${escapeHtml(core.state.query)}" data-action="search-players">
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
                            <span class="panel-caption">${filteredPlayers.length} of ${core.state.players.length} EPL players</span>
                        </div>
                        <div class="card-grid">
                            ${topDeck.map((candidate) => core.renderPlayerCard(candidate, {
                                active: candidate.id === player?.id,
                                selected: core.state.selectedIds.has(candidate.id),
                                locked: Boolean(candidate.draftedBy) && candidate.draftedBy !== core.state.guestId,
                                transferOut: candidate.id === transferOut,
                                transferTarget: Boolean(transferOut) && candidate.id !== transferOut && !core.state.selectedIds.has(candidate.id) && !candidate.draftedBy,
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

                        <article class="route-panel route-panel--nested">
                            <div class="route-panel__head">
                                <div>
                                    <p class="eyebrow">Matchday XI</p>
                                    <h2>Captain & formation</h2>
                                </div>
                                <button type="button" class="action-btn action-btn--ghost" data-action="clear-board">Clear board</button>
                            </div>
                            <div class="pitch-board">
                                ${core.renderPitchBoard(core)}
                            </div>
                            <div class="captain-list">
                                ${starters.length ? starters.map((starter) => `<button type="button" class="captain-chip ${core.state.game.captainId === starter.id ? 'is-active' : ''}" data-action="set-captain" data-player-id="${escapeHtml(starter.id)}">${core.state.game.captainId === starter.id ? 'C' : 'Set C'} · ${escapeHtml(starter.name)}</button>`).join('') : '<span class="panel-caption">Build a valid XI to assign a captain.</span>'}
                            </div>
                        </article>
                    </aside>
                </div>
            </article>
        </section>
    `;
}
