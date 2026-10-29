import { escapeHtml } from '../ui.js';
import { renderManagerLineup } from './manager-lineup.js?v=20261028-manager-lineup-1';

const FORMATIONS = ['3-4-3', '3-5-2', '4-3-3', '4-4-2', '4-5-1', '5-2-3', '5-3-2', '5-4-1'];

export function renderLineupRoute(core) {
    const starters = core.getStartingPlayers();
    const squad = core.getSelectedPlayers();
    const rosterLocked = Boolean(core.state.rosterLock);
    const gameweekLocked = core.isGameweekLocked();
    const confirmedAt = core.getLineupConfirmation();
    const canConfirm = core.canConfirmLineup();
    const savedPick = gameweekLocked && core.state.gameweekPick?.status === 'confirmed'
        ? core.state.gameweekPick
        : null;
    const savedLineup = savedPick?.players?.length
        ? {
            managerLineup: {
                managerName: 'Your',
                gameweekName: core.state.gameweekName || 'Saved gameweek',
                isFinal: false,
                formation: savedPick.formation,
                totalPoints: null,
                isSnapshot: true,
                players: savedPick.players.map((player) => ({
                    ...player,
                    isStarting: savedPick.startingPlayerIds.includes(player.playerId),
                    isCaptain: player.playerId === savedPick.captainId,
                    points: null,
                    countedPoints: 0,
                })),
            },
            managerLineupLoading: false,
            managerLineupError: '',
        }
        : null;
    const lineupStatus = confirmedAt
        ? `Confirmed${core.state.authenticated ? '' : ' on this browser'} · ${new Date(confirmedAt).toLocaleString()}`
        : core.state.gameweekPick
            ? 'Squad or lineup changed · confirm again'
            : 'Not yet confirmed';

    return `
        <section class="lineup-workspace" aria-labelledby="lineupTitle">
            <header class="route-intro">
                <p class="eyebrow">Team selection</p>
                <h2 id="lineupTitle">Formation & starting XI</h2>
                <p>${core.state.authenticated
                    ? 'Your season squad is separate. Choose a formation, 11 starters, and a captain, then confirm to save all three for this gameweek. If you change them later, confirm again.'
                    : 'Choose a formation, 11 starters, and a captain, then save the gameweek pick in this browser. Signing in switches to your separate account-backed squad; guest picks are not automatically transferred.'}</p>
            </header>

            ${savedLineup
                ? renderManagerLineup(savedLineup)
                : `<article class="route-panel lineup-panel">
                <div class="route-panel__head">
                    <div>
                        <p class="eyebrow">${rosterLocked ? 'Weekly team selection' : 'Season registration'}</p>
                        <h2>${squad.length}/15 squad · ${starters.length}/11 starting</h2>
                    </div>
                    <a class="action-btn action-btn--ghost" href="#draft" data-route="draft">${rosterLocked ? 'Manage transfers' : 'Build season squad'}</a>
                </div>

                ${core.state.error ? `<p class="panel-caption" role="alert">Squad data is unavailable: ${escapeHtml(core.state.error)}.</p>` : ''}
                ${!rosterLocked ? `
                    <div class="roster-lock-required" role="status">
                        <strong>Register your 15-player season squad first.</strong>
                        <span>Once it is locked, formation, starting players, and captain are managed here for each gameweek.</span>
                        <a class="action-btn" href="#draft" data-route="draft">Go to season squad</a>
                    </div>
                ` : `
                ${gameweekLocked ? `
                    <div class="roster-lock-required" role="status">
                        <strong>${core.state.gameweekPick?.status === 'confirmed'
                            ? 'This gameweek lineup is locked.'
                            : 'The gameweek deadline has passed.'}</strong>
                        <span>${core.state.gameweekPick?.status === 'confirmed'
                            ? 'The saved lineup above is the exact team used for this gameweek. Season transfers do not rewrite it.'
                            : 'No confirmed weekly lineup was saved before the official deadline. You can select a team for the next gameweek when it opens.'}</span>
                    </div>
                ` : `
                <div class="draft-summary lineup-budget">
                    <span class="panel-caption">£${core.getBudgetRemaining().toFixed(1)}m of £${core.getSquadBudget().toFixed(1)}m remaining</span>
                    <span class="panel-caption" role="status">Current formation: <strong>${escapeHtml(core.state.game.formation)}</strong>. The pitch preview updates when you choose a new shape.</span>
                    <div class="filter-row" aria-label="Starting formation">
                        ${FORMATIONS.map((formation) => `<button type="button" class="filter-btn ${formation === core.state.game.formation ? 'is-active' : ''}" data-action="set-formation" data-formation="${formation}" aria-pressed="${formation === core.state.game.formation}">${formation}</button>`).join('')}
                    </div>
                </div>

                <div class="pitch-board">
                    ${core.renderPitchBoard(core)}
                </div>
                <section class="starting-selection" aria-labelledby="startingSelectionTitle">
                    <div class="nexus-section-head">
                        <div>
                            <p class="eyebrow">Weekly gameweek pick</p>
                            <h3 id="startingSelectionTitle">Choose your starting XI</h3>
                        </div>
                        <span class="panel-caption">${starters.length}/11 selected · remaining players stay on the bench</span>
                    </div>
                    ${core.state.lineupSelectionError ? `<p class="forum-error" role="alert">${escapeHtml(core.state.lineupSelectionError)}</p>` : ''}
                    <div class="starting-selection__players">
                        ${squad.map((player) => {
                            const isStarting = starters.some((starter) => starter.id === player.id);
                            return `
                                <div class="starting-selection__player ${isStarting ? 'is-starting' : ''}">
                                    <span class="starting-selection__identity">
                                        <strong>${escapeHtml(player.name)}</strong>
                                        <span>${escapeHtml(player.position)} · ${escapeHtml(player.team)}</span>
                                    </span>
                                    <span class="panel-badge">${isStarting ? 'Starting' : 'Bench'}</span>
                                    <button type="button" class="action-btn action-btn--ghost"
                                        data-action="toggle-starting-player" data-player-id="${escapeHtml(player.id)}"
                                        aria-pressed="${isStarting}">
                                        ${isStarting ? 'Move to bench' : 'Add to starting XI'}
                                    </button>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </section>
                <div class="captain-list">
                    ${starters.length
                        ? starters.map((starter) => `<button type="button" class="captain-chip ${core.state.game.captainId === starter.id ? 'is-active' : ''}" data-action="set-captain" data-player-id="${escapeHtml(starter.id)}">${core.state.game.captainId === starter.id ? 'C' : 'Set C'} · ${escapeHtml(starter.name)}</button>`).join('')
                        : '<span class="panel-caption">Build a squad to choose your starting XI and captain.</span>'}
                </div>
                <p class="panel-caption" role="status">
                    ${squad.length < 15
                        ? `Draft ${15 - squad.length} more player${15 - squad.length === 1 ? '' : 's'} to complete your squad.`
                        : starters.length < 11
                            ? `Choose ${11 - starters.length} more starter${11 - starters.length === 1 ? '' : 's'} for this formation.`
                            : !canConfirm
                                ? 'Choose your captain from the starting XI.'
                                : 'Your squad and starting XI are ready to confirm for this gameweek.'}
                </p>
                <p class="panel-caption" role="status">${escapeHtml(lineupStatus)}</p>
                <button type="button" class="action-btn lineup-confirm" data-action="confirm-lineup" ${core.state.lineupSaving || !canConfirm ? 'disabled' : ''}>${core.state.lineupSaving
                    ? 'Saving gameweek pick...'
                    : core.state.authenticated ? 'Confirm gameweek pick' : 'Save gameweek pick on this device'}</button>
                `}
                `}
            </article>
            `}
        </section>
    `;
}
