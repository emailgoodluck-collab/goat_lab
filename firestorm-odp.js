const POSITION_ORDER = { GK: 1, DEF: 2, MID: 3, FW: 4 };
const POSITION_GROUPS = [
    { position: 'GK', label: 'Goalkeeper', count: 1, hint: 'Anchor' },
    { position: 'DEF', label: 'Defender', count: 4, hint: 'Back line' },
    { position: 'MID', label: 'Midfielder', count: 4, hint: 'Engine room' },
    { position: 'FW', label: 'Forward', count: 2, hint: 'Finishers' },
];
const STAT_NAMES = ['Progression', 'Accuracy', 'Agility', 'Durability', 'Tactical'];
const LS_KEYS = {
    guestId: 'firestorm.guestId',
    selectedIds: 'firestorm.selectedIds',
    chat: 'firestorm.chat',
};

const state = {
    players: [],
    filter: 'all',
    query: '',
    selectedIds: new Set(loadJson(LS_KEYS.selectedIds, [])),
    activeId: null,
    flashId: null,
    chat: loadJson(LS_KEYS.chat, []),
    guestId: ensureGuestId(),
    loading: true,
    error: null,
};

const refs = {
    leaderboardList: document.getElementById('leaderboardList'),
    statusFeed: document.getElementById('statusFeed'),
    playerSearch: document.getElementById('playerSearch'),
    filterButtons: Array.from(document.querySelectorAll('.filter-btn')),
    heroDeck: document.getElementById('heroDeck'),
    pitchBoard: document.getElementById('pitchBoard'),
    cardRail: document.getElementById('cardRail'),
    radarSvg: document.getElementById('radarSvg'),
    radarStats: document.getElementById('radarStats'),
    durabilityRing: document.getElementById('durabilityRing'),
    tierBadge: document.getElementById('tierBadge'),
    profileAvatar: document.getElementById('profileAvatar'),
    profileName: document.getElementById('profileName'),
    profileId: document.getElementById('profileId'),
    profileBudget: document.getElementById('profileBudget'),
    averageOvr: document.getElementById('averageOvr'),
    activeTier: document.getElementById('activeTier'),
    guestChip: document.getElementById('guestChip'),
    budgetRemaining: document.getElementById('budgetRemaining'),
    selectedCount: document.getElementById('selectedCount'),
    playerCountLabel: document.getElementById('playerCountLabel'),
    terminalLog: document.getElementById('terminalLog'),
    terminalForm: document.getElementById('terminalForm'),
    terminalInput: document.getElementById('terminalInput'),
    refreshButton: document.getElementById('refreshButton'),
    clearBoardButton: document.getElementById('clearBoardButton'),
};

init();

function init() {
    bindEvents();
    mountRadarDefs();
    seedChat();
    renderStaticShell();
    refreshLoop();
}

function bindEvents() {
    refs.playerSearch.addEventListener('input', () => {
        state.query = refs.playerSearch.value.trim().toLowerCase();
        renderAll();
    });

    refs.filterButtons.forEach((button) => {
        button.addEventListener('click', () => {
            state.filter = button.dataset.filter || 'all';
            refs.filterButtons.forEach((candidate) => candidate.classList.toggle('is-active', candidate === button));
            renderAll();
        });
    });

    refs.terminalForm.addEventListener('submit', (event) => {
        event.preventDefault();
        handleTerminalSubmit();
    });

    refs.refreshButton.addEventListener('click', () => {
        appendMessage('system', 'Recharging the matchday loop...');
        refreshLoop();
    });

    refs.clearBoardButton.addEventListener('click', () => {
        clearBoard();
    });

    window.addEventListener('keydown', (event) => {
        if (event.key === '/' && document.activeElement !== refs.terminalInput && document.activeElement !== refs.playerSearch) {
            event.preventDefault();
            refs.terminalInput.focus();
        }
    });
}

async function refreshLoop() {
    state.loading = true;
    state.error = null;
    renderStaticShell();

    try {
        const playersResponse = await fetch('/api/fantasy/players');
        if (!playersResponse.ok) {
            throw new Error(`Player endpoint returned ${playersResponse.status}`);
        }

        const playersPayload = await playersResponse.json();
        const players = Array.isArray(playersPayload.players) ? playersPayload.players : [];
        state.players = players
            .map(normalizePlayer)
            .sort((a, b) => {
                const ovrDelta = b.stats.ovr - a.stats.ovr;
                if (ovrDelta !== 0) return ovrDelta;
                return (b.stats.selectedByPercent - a.stats.selectedByPercent) || (POSITION_ORDER[a.position] - POSITION_ORDER[b.position]);
            });

        if (!state.activeId && state.players.length > 0) {
            state.activeId = state.players[0].id;
        }

        await hydrateSquadFromServer();
        appendMessage('system', `Loaded ${state.players.length} player cards into the matchday board.`);
    } catch (error) {
        state.error = error instanceof Error ? error.message : String(error);
        appendMessage('system', `Matchday load stalled: ${state.error}`);
    } finally {
        state.loading = false;
        renderAll();
    }
}

async function hydrateSquadFromServer() {
    // Firestorm keeps squad state local so the matchday board stays responsive
    // even when the authenticated fantasy flow is offline or unavailable.
    const ids = Array.from(state.selectedIds);
    if (ids.length > 0 && !state.activeId) {
        state.activeId = ids[0];
    }
}

function normalizePlayer(player) {
    const stats = deriveStats(player);
    return {
        ...player,
        id: String(player.id),
        position: String(player.position || 'MID').toUpperCase(),
        team: String(player.team || 'UNK'),
        stats,
    };
}

function deriveStats(player) {
    const position = String(player.position || 'MID').toUpperCase();
    const form = Number(player.form ?? 0);
    const pointsPerGame = Number(player.pointsPerGame ?? 0);
    const totalPoints = Number(player.totalPoints ?? 0);
    const selectedByPercent = Number(player.selectedByPercent ?? 0);
    const price = Number(player.price ?? 0);
    const chance = player.chanceOfPlayingNext == null ? 88 : Number(player.chanceOfPlayingNext);
    const positionBoost = { GK: -2, DEF: 5, MID: 9, FW: 11 }[position] || 0;

    const ovr = clamp(Math.round(34 + pointsPerGame * 8.2 + form * 5.2 + totalPoints / 40 + selectedByPercent / 5 + price * 2.2 + positionBoost), 45, 99);
    const pace = clamp(Math.round(ovr * 0.43 + (position === 'FW' ? 18 : position === 'MID' ? 14 : 6)), 20, 99);
    const agility = clamp(Math.round(ovr * 0.46 + form * 4 + (position === 'MID' ? 12 : 5)), 20, 99);
    const shooting = clamp(Math.round(ovr * 0.39 + pointsPerGame * 11.5 + (position === 'FW' ? 18 : position === 'MID' ? 10 : 0)), 20, 99);
    const durability = clamp(Math.round(chance * 0.6 + totalPoints / 18 + (position === 'DEF' ? 12 : 0)), 20, 99);
    const tactical = clamp(Math.round(ovr * 0.5 + (position === 'DEF' ? 16 : position === 'MID' ? 10 : 5)), 20, 99);
    const progression = clamp(Math.round((ovr + form * 9 + pointsPerGame * 7) / 3), 30, 99);
    const accuracy = clamp(Math.round((shooting + pointsPerGame * 8 + form * 3) / 2), 20, 99);
    const shotProgress = clamp(Math.round((progression + accuracy) / 2), 20, 99);
    const tier = ovr >= 92 ? 'Tier V' : ovr >= 86 ? 'Tier IV' : ovr >= 78 ? 'Tier III' : ovr >= 68 ? 'Tier II' : 'Tier I';
    const rarity = ovr >= 92 ? 'mythic' : ovr >= 86 ? 'elite' : ovr >= 78 ? 'rare' : 'core';

    return {
        ovr,
        pace,
        agility,
        shooting,
        durability,
        tactical,
        progression,
        accuracy,
        shotProgress,
        selectedByPercent,
        tier,
        rarity,
    };
}

function renderStaticShell() {
    refs.guestChip.textContent = state.guestId ? `Matchday ID ${shortId(state.guestId)}` : 'Matchday sync pending';
    refs.profileAvatar.textContent = initialsFromId(state.guestId);
    refs.profileName.textContent = state.guestId ? 'Bench captain' : 'Awaiting kickoff';
    refs.profileId.textContent = shortId(state.guestId, 12);
    refs.playerCountLabel.textContent = state.loading ? 'Loading the squad...' : `${state.players.length} players ready for selection`;
}

function renderAll() {
    renderLeaderboard();
    renderStatusFeed();
    renderHero();
    renderPitch();
    renderCards();
    renderRadar();
    renderProfile();
    renderTerminal();
}

function renderLeaderboard() {
    const topPlayers = getVisiblePlayers().slice(0, 3);
    if (!topPlayers.length) {
        refs.leaderboardList.innerHTML = '<div class="empty-state">No player cards yet. Tap refresh to load the squad.</div>';
        return;
    }

    refs.leaderboardList.innerHTML = topPlayers.map((player, index) => {
        const stats = player.stats;
        return `
            <article class="rank-card ${state.activeId === player.id ? 'is-active' : ''}">
                <div class="rank-card__index">#${index + 1}</div>
                <div class="rank-card__body">
                    <div class="rank-card__title">
                        <strong>${escapeHtml(player.name)}</strong>
                        <span>${escapeHtml(player.team)} · ${escapeHtml(player.position)}</span>
                    </div>
                    <div class="rank-card__bars">
                        <div class="rank-mini">
                            <span>OVR</span>
                            <strong>${stats.ovr}</strong>
                        </div>
                        <div class="rank-mini">
                            <span>Form</span>
                            <strong>${Number(player.form ?? 0).toFixed(1)}</strong>
                        </div>
                    </div>
                </div>
            </article>
        `;
    }).join('');
}

function renderStatusFeed() {
    const selected = getSelectedPlayers();
    const active = getActivePlayer();
    const budget = getBudgetRemaining();
    const messages = [
        {
            title: state.loading ? 'Tuning the matchday tunnel' : 'Matchday tunnel online',
            copy: state.loading ? 'Waiting for the squad sheet.' : `${state.players.length} cards loaded; ${selected.length}/11 locked.`,
        },
        {
            title: 'Budget watch',
            copy: `£${budget.toFixed(1)}m remaining from the £200.0m pool.`,
        },
        {
            title: active ? `Active target: ${active.name}` : 'No active target',
            copy: active ? `${active.team} · ${active.position} · OVR ${active.stats.ovr}` : 'Select a card to inspect the radar.',
        },
    ];

    refs.statusFeed.innerHTML = messages.map((item) => `
        <div class="status-item">
            <strong>${escapeHtml(item.title)}</strong>
            <span>${escapeHtml(item.copy)}</span>
        </div>
    `).join('');
}

function renderHero() {
    const active = getActivePlayer();
    if (!active) {
        refs.heroDeck.innerHTML = '<div class="empty-state">No active player. Pick a card to light up the captain slot.</div>';
        return;
    }

    const stats = active.stats;
    const selected = state.selectedIds.has(active.id);
    refs.heroDeck.innerHTML = `
        <article class="hero-card ${selected ? 'is-selected' : ''}">
            <div class="hero-card__grid">
                <div class="hero-card__copy">
                    <div class="hero-card__title">
                        <div>
                            <p class="eyebrow">Draft leader</p>
                            <h3>${escapeHtml(active.name)}</h3>
                        </div>
                        <div class="hero-card__rating">
                            <div class="ovr">${stats.ovr}</div>
                            <div class="ovr-label">OVR</div>
                        </div>
                    </div>

                    <div class="hero-meta">
                        <span>${escapeHtml(active.team)}</span>
                        <span>${escapeHtml(active.position)}</span>
                        <span>${escapeHtml(stats.tier)}</span>
                        <span>${selected ? 'Locked in' : 'Available'}</span>
                    </div>

                    <div class="hero-stats">
                        ${heroStatRow('Pace / Agility', stats.pace, stats.agility)}
                        ${heroStatRow('Shooting / Finishing', stats.shooting, stats.shotProgress)}
                        ${heroStatRow('Durability / Stamina', stats.durability, stats.tactical)}
                    </div>
                </div>

                <div class="hero-card__visual">
                    <div class="hero-card__frame">
                        <div class="hero-club"><i class="fa-solid fa-bolt"></i> Matchday core</div>
                        <div class="hero-card__portrait" aria-label="${escapeHtml(active.name)} portrait">
                            <span>${escapeHtml(initialsFromName(active.name))}</span>
                            <small>${escapeHtml(active.team)}</small>
                        </div>
                        <div class="hero-card__hint">${escapeHtml(active.name)} is climbing the live form ladder.</div>
                    </div>
                </div>
            </div>
        </article>
    `;
}

function renderPitch() {
    const selected = getSelectedPlayers();
    const slots = POSITION_GROUPS.map((group) => {
        const players = selected.filter((player) => player.position === group.position);
        const renderedSlots = [];

        for (let index = 0; index < group.count; index += 1) {
            const player = players[index];
            renderedSlots.push(player
                ? `
                    <article class="slot is-filled ${player.id === state.activeId ? 'is-selected' : ''}" data-player-id="${player.id}">
                        <div class="slot__name">${escapeHtml(player.name)}</div>
                        <div class="slot__meta">
                            <span>${escapeHtml(player.team)}</span>
                            <span class="slot__badge">${player.stats.ovr}</span>
                        </div>
                    </article>
                `
                : `
                    <article class="slot">
                        <div class="slot__name">Open ${group.position} slot</div>
                        <div class="slot__meta">
                            <span>${escapeHtml(group.hint)}</span>
                            <span class="slot__badge">${index + 1}/${group.count}</span>
                        </div>
                    </article>
                `);
        }

        return `
            <div class="line-row">
                <div class="line-label">
                    <strong>${group.position}</strong>
                    <span>${group.label} · ${group.count} slots</span>
                </div>
                <div class="line-slots">${renderedSlots.join('')}</div>
            </div>
        `;
    }).join('');

    refs.pitchBoard.innerHTML = slots;
}

function renderCards() {
    const players = getVisiblePlayers();
    if (!players.length) {
        refs.cardRail.innerHTML = '<div class="empty-state">No cards match the current filter. Try a different search or position.</div>';
        return;
    }

    refs.cardRail.innerHTML = players.slice(0, 12).map((player) => {
        const stats = player.stats;
        const selected = state.selectedIds.has(player.id);
        const locked = Boolean(player.draftedBy) && player.draftedBy !== state.guestId && !selected;
        const justSelected = state.flashId === player.id;

        return `
            <article
                class="draft-card ${selected ? 'is-selected' : ''} ${locked ? 'is-locked' : ''} ${justSelected ? 'is-just-selected' : ''}"
                data-player-id="${player.id}"
                aria-label="${escapeHtml(player.name)} draft card"
            >
                <div class="draft-card__top">
                    <div>
                        <div class="draft-card__meta">
                            <span>${escapeHtml(player.team)}</span>
                            <span>${escapeHtml(player.position)}</span>
                        </div>
                        <h3 class="draft-card__name">${escapeHtml(player.name)}</h3>
                    </div>
                    <div class="draft-card__rating">
                        <strong>${stats.ovr}</strong>
                        <span>OVR</span>
                    </div>
                </div>

                <div class="draft-card__mid">
                    ${cardBar('Pace / Agility', stats.pace, stats.agility)}
                    ${cardBar('Shooting / Finishing', stats.shooting, stats.shotProgress)}
                    ${cardBar('Durability / Stamina', stats.durability, stats.tactical)}
                </div>

                <div class="draft-card__footer">
                    <span>Form ${Number(player.form ?? 0).toFixed(1)}</span>
                    <span>£${Number(player.price ?? 0).toFixed(1)}m</span>
                    <span class="draft-card__action ${selected ? 'is-selected' : ''}">${locked ? 'Locked' : selected ? 'Selected' : 'Draft'}</span>
                </div>

                <div class="draft-card__badge ${stats.rarity}"></div>
            </article>
        `;
    }).join('');

    refs.cardRail.querySelectorAll('[data-player-id]').forEach((card) => {
        card.addEventListener('click', () => {
            togglePlayer(card.dataset.playerId);
        });
    });
}

function renderRadar() {
    const player = getActivePlayer();
    const stats = player ? player.stats : fallbackRadar();
    const values = [
        stats.progression,
        stats.accuracy,
        stats.agility,
        stats.durability,
        stats.tactical,
    ];

    const svg = refs.radarSvg;
    const size = 420;
    const cx = 210;
    const cy = 210;
    const radius = 138;
    const ringSteps = 4;
    const angleOffset = -Math.PI / 2;
    const axisAngles = STAT_NAMES.map((_, index) => angleOffset + (Math.PI * 2 * index) / STAT_NAMES.length);

    const defs = `
        <defs>
            <linearGradient id="ringGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#78e9dd"></stop>
                <stop offset="100%" stop-color="#d8f85f"></stop>
            </linearGradient>
        </defs>
    `;

    const grid = [];
    for (let step = ringSteps; step >= 1; step -= 1) {
        const r = (radius / ringSteps) * step;
        const points = axisAngles.map((angle) => pointOnCircle(cx, cy, r, angle)).join(' ');
        grid.push(`<polygon class="grid-line" points="${points}"></polygon>`);
    }

    const axes = axisAngles.map((angle) => {
        const outer = pointOnCircle(cx, cy, radius, angle);
        return `<line class="axis-line" x1="${cx}" y1="${cy}" x2="${outer.x}" y2="${outer.y}"></line>`;
    }).join('');

    const labels = STAT_NAMES.map((label, index) => {
        const labelPoint = pointOnCircle(cx, cy, radius + 22, axisAngles[index]);
        const anchor = labelPoint.x < cx - 10 ? 'end' : labelPoint.x > cx + 10 ? 'start' : 'middle';
        const dy = labelPoint.y < cy ? -2 : 12;
        return `<text x="${labelPoint.x}" y="${labelPoint.y + dy}" text-anchor="${anchor}">${label}</text>`;
    }).join('');

    const polygonPoints = values.map((value, index) => {
        const scaled = (value / 100) * radius;
        const point = pointOnCircle(cx, cy, scaled, axisAngles[index]);
        return `${point.x},${point.y}`;
    }).join(' ');

    const points = values.map((value, index) => {
        const scaled = (value / 100) * radius;
        const point = pointOnCircle(cx, cy, scaled, axisAngles[index]);
        return `<circle class="radar-point" cx="${point.x}" cy="${point.y}" r="4.5"></circle>`;
    }).join('');

    svg.innerHTML = `${defs}${grid.join('')}${axes}
        <polygon class="radar-polygon" points="${polygonPoints}"></polygon>
        ${points}
        ${labels}`;

    const ringRadius = 60;
    const ringCircumference = 2 * Math.PI * ringRadius;
    const durabilityOffset = ringCircumference - ringCircumference * (stats.durability / 100);
    refs.durabilityRing.setAttribute('stroke-dasharray', `${ringCircumference}`);
    refs.durabilityRing.setAttribute('stroke-dashoffset', `${durabilityOffset}`);

    refs.radarStats.innerHTML = [
        radarStat('Progression', stats.progression),
        radarStat('Accuracy', stats.accuracy),
        radarStat('Agility', stats.agility),
        radarStat('Durability', stats.durability),
    ].join('');

    refs.tierBadge.textContent = player ? stats.tier : 'Tier I';
    refs.activeTier.textContent = player ? stats.tier : 'Tier I';
}

function renderProfile() {
    const selected = getSelectedPlayers();
    const totalBudget = selected.reduce((sum, player) => sum + Number(player.price ?? 0), 0);
    const averageOvr = selected.length
        ? (selected.reduce((sum, player) => sum + player.stats.ovr, 0) / selected.length).toFixed(1)
        : '--';

    refs.selectedCount.textContent = String(selected.length);
    refs.budgetRemaining.textContent = (200 - totalBudget).toFixed(1);
    refs.profileBudget.textContent = (200 - totalBudget).toFixed(1);
    refs.averageOvr.textContent = averageOvr;
    refs.playerCountLabel.textContent = `${state.players.length} local players available`;
}

function renderTerminal() {
    refs.terminalLog.innerHTML = state.chat.map((line) => `
        <article class="terminal-line" data-role="${line.role}">
            <div class="terminal-line__meta">${escapeHtml(line.role)} · ${formatTime(line.time)}</div>
            <div class="terminal-line__body">${escapeHtml(line.text)}</div>
        </article>
    `).join('');

    refs.terminalLog.scrollTop = refs.terminalLog.scrollHeight;
}

function renderHeroFallback() {
    refs.heroDeck.innerHTML = '<div class="empty-state">Loading the hero deck...</div>';
}

function getVisiblePlayers() {
    return state.players.filter((player) => {
        const matchesFilter = state.filter === 'all' ? true : player.position === state.filter;
        const haystack = `${player.name} ${player.team} ${player.position}`.toLowerCase();
        const matchesQuery = state.query ? haystack.includes(state.query) : true;
        return matchesFilter && matchesQuery;
    });
}

function getSelectedPlayers() {
    return Array.from(state.selectedIds)
        .map((id) => state.players.find((player) => player.id === id))
        .filter(Boolean);
}

function getActivePlayer() {
    return state.players.find((player) => player.id === state.activeId)
        || getSelectedPlayers()[0]
        || state.players[0]
        || null;
}

function getBudgetRemaining() {
    const selected = getSelectedPlayers();
    const spent = selected.reduce((sum, player) => sum + Number(player.price ?? 0), 0);
    return 200 - spent;
}

function togglePlayer(playerId) {
    const player = state.players.find((candidate) => candidate.id === playerId);
    if (!player) return;

    const selected = state.selectedIds.has(playerId);
    const locked = Boolean(player.draftedBy) && player.draftedBy !== state.guestId && !selected;
    if (locked) {
        appendMessage('system', `${player.name} is already locked by another manager.`);
        return;
    }

    if (!selected && state.selectedIds.size >= 11) {
        appendMessage('system', 'Bench is full: release a slot or clear the board before adding another player.');
        return;
    }

    const previousSnapshot = {
        draftedBy: player.draftedBy ?? null,
        draftedAt: player.draftedAt ?? null,
        status: player.status ?? 'available',
    };

    if (selected) {
        state.selectedIds.delete(playerId);
        player.draftedBy = null;
        player.draftedAt = null;
        player.status = 'available';
    } else {
        state.selectedIds.add(playerId);
        player.draftedBy = state.guestId;
        player.draftedAt = new Date().toISOString();
        player.status = 'drafted';
    }

    state.activeId = playerId;
    state.flashId = playerId;
    saveSelection();
    renderAll();

    window.setTimeout(() => {
        if (state.flashId === playerId) {
            state.flashId = null;
            renderCards();
        }
    }, 700);

    const nextState = !selected;
    commitDraft(player, nextState, previousSnapshot)
        .then(() => {
            appendMessage('system', `${player.name} ${nextState ? 'signed' : 'released'} on the matchday board.`);
        })
        .then(() => renderAll())
        .catch((error) => {
            if (nextState) {
                state.selectedIds.delete(playerId);
            } else {
                state.selectedIds.add(playerId);
            }

            Object.assign(player, previousSnapshot);
            saveSelection();
            renderAll();
            appendMessage('system', `Draft bridge rollback: ${error instanceof Error ? error.message : String(error)}`);
        });
}

async function commitDraft(player, selected, previousSnapshot) {
    void selected;
    void previousSnapshot;
    return Promise.resolve();
}

async function clearBoard() {
    const selected = getSelectedPlayers();
    if (!selected.length) {
        appendMessage('system', 'No locked players on the board to clear.');
        return;
    }

    appendMessage('system', `Clearing ${selected.length} locked slots from the board...`);

    const operations = selected.map((player) => commitDraft(player, false, {
        draftedBy: player.draftedBy ?? null,
        draftedAt: player.draftedAt ?? null,
        status: player.status ?? 'available',
    }).catch(() => null));

    await Promise.all(operations);
    state.selectedIds = new Set();
    saveSelection();
    renderAll();
    appendMessage('system', 'Board cleared and squad sheet reset.');
}

function handleTerminalSubmit() {
    const text = refs.terminalInput.value.trim();
    if (!text) return;

    appendMessage('manager', text);
    refs.terminalInput.value = '';

    if (text === '/clear') {
        clearChat();
        return;
    }

    if (text.startsWith('/sync')) {
        appendMessage('assistant', 'Starting a fresh squad sweep. Player cards will reload from the matchday board.');
        refreshLoop();
        return;
    }

    if (text.startsWith('/radar')) {
        const player = getActivePlayer();
        if (!player) {
            appendMessage('assistant', 'No active player selected. Tap a card to light the radar.');
            return;
        }

        const stats = player.stats;
        appendMessage('assistant', `${player.name}: OVR ${stats.ovr}, progression ${stats.progression}, accuracy ${stats.accuracy}, durability ${stats.durability}.`);
        return;
    }

    if (text.startsWith('/board')) {
        const selected = getSelectedPlayers();
        appendMessage('assistant', `${selected.length} players locked. Budget remaining £${getBudgetRemaining().toFixed(1)}m.`);
        return;
    }

    window.setTimeout(() => {
        appendMessage('assistant', `Matchday note logged: "${text.slice(0, 72)}"${text.length > 72 ? '...' : ''}`);
    }, 220);
}

function clearChat() {
    state.chat = [];
    saveChat();
    seedChat(true);
    renderTerminal();
}

function seedChat(force = false) {
    if (!force && state.chat.length) return;

    state.chat = [
        { role: 'system', text: 'Matchday ODP initialized locally. No cloud handshake required.', time: new Date().toISOString() },
        { role: 'system', text: 'Draft cards, radar vectors, and terminal messages are bound to local state.', time: new Date().toISOString() },
    ];
    saveChat();
}

function appendMessage(role, text) {
    state.chat.push({ role, text, time: new Date().toISOString() });
    state.chat = state.chat.slice(-60);
    saveChat();
    renderTerminal();
}

function saveSelection() {
    localStorage.setItem(LS_KEYS.selectedIds, JSON.stringify(Array.from(state.selectedIds)));
}

function saveChat() {
    localStorage.setItem(LS_KEYS.chat, JSON.stringify(state.chat));
}

function loadJson(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return fallback;
        return JSON.parse(raw);
    } catch (_error) {
        return fallback;
    }
}

function ensureGuestId() {
    const existing = localStorage.getItem(LS_KEYS.guestId);
    if (existing) return existing;

    const generated = `guest_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(LS_KEYS.guestId, generated);
    return generated;
}

function mountRadarDefs() {
    refs.radarSvg.innerHTML = `
        <defs>
            <linearGradient id="ringGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#78e9dd"></stop>
                <stop offset="100%" stop-color="#d8f85f"></stop>
            </linearGradient>
        </defs>
    `;
}

function heroStatRow(label, primary, secondary) {
    return `
        <div class="stat-row">
            <div class="stat-row__label">
                <span>${escapeHtml(label)}</span>
                <span>${primary} / ${secondary}</span>
            </div>
            <div class="bar"><span style="width:${Math.min(100, Math.max(primary, secondary))}%"></span></div>
        </div>
    `;
}

function cardBar(label, primary, secondary) {
    return `
        <div class="draft-card__metric">
            <div class="draft-card__metric-head">
                <span>${escapeHtml(label)}</span>
                <span>${primary} / ${secondary}</span>
            </div>
            <div class="bar"><span style="width:${Math.min(100, Math.max(primary, secondary))}%"></span></div>
        </div>
    `;
}

function radarStat(label, value) {
    return `
        <div class="radar-stat">
            <span>${escapeHtml(label)}</span>
            <strong>${value}</strong>
        </div>
    `;
}

function fallbackRadar() {
    return {
        progression: 50,
        accuracy: 50,
        agility: 50,
        durability: 50,
        tactical: 50,
    };
}

function pointOnCircle(cx, cy, radius, angle) {
    return {
        x: Number((cx + Math.cos(angle) * radius).toFixed(1)),
        y: Number((cy + Math.sin(angle) * radius).toFixed(1)),
    };
}

function getPositionLabel(position) {
    return POSITION_GROUPS.find((group) => group.position === position)?.label || position;
}

function shortId(value, length = 8) {
    if (!value) return 'guest';
    const text = String(value);
    return text.length <= length ? text : `${text.slice(0, length)}...`;
}

function initialsFromId(value) {
    if (!value) return 'FS';
    const clean = String(value).replace(/[^a-z0-9]/gi, ' ').trim();
    if (!clean) return 'FS';
    return clean
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0])
        .join('')
        .toUpperCase();
}

function initialsFromName(value) {
    if (!value) return 'FS';
    return String(value)
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0])
        .join('')
        .toUpperCase();
}

function formatTime(iso) {
    try {
        return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (_error) {
        return '--:--';
    }
}

function escapeHtml(value) {
    const div = document.createElement('div');
    div.textContent = String(value ?? '');
    return div.innerHTML;
}

function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}
