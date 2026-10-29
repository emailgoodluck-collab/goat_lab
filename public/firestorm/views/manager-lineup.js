import { escapeHtml } from '../ui.js';

const POSITIONS = [
    { key: 'GK', label: 'Goalkeeper', count: 1 },
    { key: 'DEF', label: 'Defenders' },
    { key: 'MID', label: 'Midfielders' },
    { key: 'FW', label: 'Forwards' },
];

export function renderManagerLineup(state) {
    if (state.managerLineupLoading) {
        return '<article class="route-panel"><div class="empty-state" role="status">Loading the saved formation and official points...</div></article>';
    }
    if (state.managerLineupError) {
        return `<article class="route-panel"><div class="empty-state" role="alert">Manager lineup could not be loaded: ${escapeHtml(state.managerLineupError)}</div></article>`;
    }

    const lineup = state.managerLineup;
    if (!lineup) {
        return '<article class="route-panel"><div class="empty-state">Select a manager to view their saved formation and gameweek points.</div></article>';
    }

    const starters = lineup.players.filter((player) => player.isStarting);
    const bench = lineup.players.filter((player) => !player.isStarting);
    const [defenders, midfielders, forwards] = lineup.formation.split('-').map(Number);
    const positionCounts = { GK: 1, DEF: defenders, MID: midfielders, FW: forwards };
    const formationRows = POSITIONS.map((position) => {
        const players = starters.filter((player) => player.position === position.key);
        const count = position.count || positionCounts[position.key];
        return `
            <div class="line-row">
                <div class="line-label">
                    <strong>${position.key}</strong>
                    <span>${position.label} · ${players.length}/${count}</span>
                </div>
                <div class="line-slots">
                    ${players.map((player) => renderPlayerSlot(player)).join('')}
                </div>
            </div>
        `;
    }).join('');

    return `
        <article class="route-panel manager-lineup" aria-label="Manager gameweek formation">
            <div class="route-panel__head">
                <div>
                    <p class="eyebrow">${escapeHtml(lineup.gameweekName)} · ${lineup.isSnapshot ? 'Locked saved lineup' : lineup.isFinal ? 'Final points' : 'Live points'}</p>
                    <h2>${lineup.isSnapshot ? 'Your saved formation' : `${escapeHtml(lineup.managerName)}'s formation`}</h2>
                </div>
                <span class="panel-badge">${escapeHtml(lineup.formation)}</span>
            </div>
            <p class="panel-caption">${lineup.isSnapshot
                ? 'This saved starting XI and bench are kept as they were locked for the gameweek, separate from your current season squad.'
                : `${lineup.totalPoints} points from the confirmed starting XI. The captain's official points are doubled; bench points are shown separately.`}</p>
            <div class="pitch-board">${formationRows}</div>
            <section class="starting-selection" aria-label="Saved substitutes">
                <div class="nexus-section-head">
                    <div><p class="eyebrow">Saved bench</p><h3>Substitutes</h3></div>
                </div>
                <div class="starting-selection__players">
                    ${bench.length
                        ? bench.map((player) => renderBenchPlayer(player)).join('')
                        : '<p class="panel-caption">No saved substitutes.</p>'}
                </div>
            </section>
        </article>
    `;
}

function renderPlayerSlot(player) {
    const points = player.points === null ? '' : ` · ${player.points} pts`;
    const badge = player.isCaptain
        ? 'C'
        : player.points === null
            ? 'XI'
            : `${player.countedPoints} counted`;
    return `
        <article class="slot is-filled">
            <div class="slot__name">${escapeHtml(player.name)}</div>
            <div class="slot__meta">
                <span>${escapeHtml(player.team)}${points}</span>
                <span class="slot__badge">${escapeHtml(badge)}</span>
            </div>
        </article>
    `;
}

function renderBenchPlayer(player) {
    return `
        <div class="starting-selection__player">
            <span class="starting-selection__identity">
                <strong>${escapeHtml(player.name)}</strong>
                <span>${escapeHtml(player.position)} · ${escapeHtml(player.team)}${player.points === null ? '' : ` · ${player.points} points`}</span>
            </span>
            <span class="panel-badge">Bench</span>
        </div>
    `;
}
