import { escapeHtml } from '../ui.js';

const ROOMS = [
    { id: 'banter-ground', label: 'Banter Ground', hint: 'Loose chat, reactions, and quick fire takes.' },
    { id: 'draft-lab', label: 'Draft Lab', hint: 'Lineups, player calls, and squad locks.' },
    { id: 'prediction-desk', label: 'Prediction Desk', hint: 'Forecasts, fixture reads, and result calls.' },
    { id: 'club-rivals', label: 'Club Rivals', hint: 'Team-specific banter and rivalry heat.' },
];

export function renderForumRoute(core) {
    const activeRoom = core.state.forumRoom;
    const messages = core.state.chat.filter((entry) => entry.room === activeRoom).slice(-18);
    const activeConfig = ROOMS.find((room) => room.id === activeRoom) || ROOMS[0];
    const messageCount = messages.length;
    const publicPulse = `${messageCount} public posts in ${activeConfig.label}`;

    return `
        <section class="route-grid route-grid--forum">
            <article class="route-panel route-panel--wide">
                <div class="route-panel__head">
                    <div>
                        <p class="eyebrow">Live shout</p>
                        <h2>Community chatter</h2>
                    </div>
                    <span class="panel-badge">Room ${escapeHtml(activeRoom)}</span>
                </div>

                <div class="room-tabs" role="tablist" aria-label="Forum rooms">
                    ${ROOMS.map((room) => `
                        <button type="button" class="room-tab ${room.id === activeRoom ? 'is-active' : ''}" data-action="set-room" data-room="${escapeHtml(room.id)}">${escapeHtml(room.label)}</button>
                    `).join('')}
                </div>

                <div class="forum-banner">
                    <div>
                        <p class="eyebrow">Current lane</p>
                        <h3>${escapeHtml(activeConfig.label)}</h3>
                    </div>
                    <p>${escapeHtml(activeConfig.hint)}</p>
                </div>

                <div class="forum-summary" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:10px 0 14px;">
                    <div class="summary-chip" style="padding:10px 12px;border:1px solid rgba(255,255,255,0.08);border-radius:12px;background:rgba(255,255,255,0.03);">
                        <div style="font-size:0.68rem;letter-spacing:0.12em;text-transform:uppercase;color:rgba(236,249,244,0.7);">Pulse</div>
                        <strong style="display:block;font-size:1.5rem;line-height:1.2;">${messageCount}</strong>
                    </div>
                    <div class="summary-chip" style="padding:10px 12px;border:1px solid rgba(255,255,255,0.08);border-radius:12px;background:rgba(255,255,255,0.03);">
                        <div style="font-size:0.68rem;letter-spacing:0.12em;text-transform:uppercase;color:rgba(236,249,244,0.7);">Room</div>
                        <strong style="display:block;font-size:1rem;line-height:1.2;">${escapeHtml(activeConfig.label)}</strong>
                    </div>
                    <div class="summary-chip" style="padding:10px 12px;border:1px solid rgba(255,255,255,0.08);border-radius:12px;background:rgba(255,255,255,0.03);">
                        <div style="font-size:0.68rem;letter-spacing:0.12em;text-transform:uppercase;color:rgba(236,249,244,0.7);">Scale</div>
                        <strong style="display:block;font-size:1rem;line-height:1.2;">100k+ users</strong>
                    </div>
                </div>

                <div class="chat-stream">
                    ${messages.length ? messages.map((entry) => `
                        <article class="chat-item chat-item--${escapeHtml(entry.role)}">
                            <div class="chat-item__meta">
                                <span>${escapeHtml(entry.role)}</span>
                                <span>${new Date(entry.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                            <p>${escapeHtml(entry.text)}</p>
                        </article>
                    `).join('') : '<div class="empty-state">Start a room thread to light up the matrix.</div>'}
                </div>

                <div class="forum-status" style="margin-top:12px;padding:12px;border:1px solid rgba(120,233,221,0.18);border-radius:12px;background:rgba(120,233,221,0.06);color:rgba(236,249,244,0.9);">
                    ${escapeHtml(publicPulse)} · public comments are routed by room, not a single-line text box.
                </div>

                <form class="chat-form" data-action="forum-form">
                    <input type="text" name="message" placeholder="Post banter, lineup ideas, or a match call" autocomplete="off">
                    <button type="submit" class="action-btn">Send</button>
                    <button type="button" class="action-btn action-btn--ghost" data-action="clear-chat">Clear room</button>
                </form>
            </article>

            <aside class="route-stack">
                <article class="route-panel">
                    <div class="route-panel__head">
                        <div>
                            <p class="eyebrow">Rooms</p>
                            <h2>Channels</h2>
                        </div>
                    </div>
                    <div class="forum-capsules">
                        ${ROOMS.map((room) => `
                            <button type="button" class="forum-capsule ${room.id === activeRoom ? 'is-active' : ''}" data-action="set-room" data-room="${escapeHtml(room.id)}">
                                <strong>${escapeHtml(room.label)}</strong>
                                <span>${escapeHtml(room.hint)}</span>
                            </button>
                        `).join('')}
                    </div>
                </article>
            </aside>
        </section>
    `;
}
