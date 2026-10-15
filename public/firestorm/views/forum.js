import { escapeHtml } from '../ui.js';

const ROOMS = [
    { id: 'banter-ground', label: 'Banter Ground', short: 'Banter', hint: 'Quick takes, matchday energy, and the big calls.', icon: '◉' },
];

let forumSearchQuery = '';

function formatManagerStats(manager) {
    const rank = Number.isSafeInteger(manager.managerRank) ? `#${manager.managerRank}` : 'Pending';
    const points = Number.isFinite(manager.weeklyPoints) ? `${manager.weeklyPoints} GW pts` : 'GW score pending';
    return `${rank} · ${points}`;
}

function managerWithLiveScore(manager, core) {
    return core.getCommunityLeaderboard().find((entry) => entry.id === manager.authorId) || manager;
}

function managerInitials(name) {
    return String(name || 'Manager')
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part.charAt(0))
        .join('')
        .toUpperCase() || 'M';
}

function renderReply(reply, postId, core, index) {
    reply = managerWithLiveScore(reply, core);
    const author = reply.authorName || 'Manager';
    const isSelf = Boolean(core.state.currentUserId && reply.authorId === core.state.currentUserId);
    return `
        <article class="gdf-forum__reply ${isSelf ? 'gdf-forum__reply--self' : 'gdf-forum__reply--other'}"
            style="animation-delay:${Math.min(index, 8) * 25}ms">
            <span class="gdf-forum__avatar gdf-forum__avatar--small" aria-hidden="true">${escapeHtml(managerInitials(author))}</span>
            <div class="gdf-forum__reply-body">
                <div class="gdf-forum__post-meta">
                    <strong>${escapeHtml(author)}</strong>
                    <span>${escapeHtml(formatManagerStats(reply))}</span>
                    <time>${escapeHtml(new Date(reply.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }))}</time>
                </div>
                <p>${escapeHtml(reply.text)}</p>
                <button type="button" class="gdf-forum__text-action" data-action="reply-to-author"
                    data-post-id="${escapeHtml(postId)}"
                    data-reply-id="${escapeHtml(reply.id || '')}"
                    data-author-name="${escapeHtml(author)}">Reply to ${escapeHtml(author)}</button>
            </div>
        </article>
    `;
}

function renderReplyComposer(postId) {
    return `
        <form class="gdf-forum__reply-composer" data-action="forum-reply-form" data-post-id="${escapeHtml(postId)}">
            <label class="visually-hidden" for="forum-reply-${escapeHtml(postId)}">Write a reply</label>
            <textarea id="forum-reply-${escapeHtml(postId)}" name="message" data-forum-message
                maxlength="500" rows="2" placeholder="Add to the conversation…" required></textarea>
            <div class="gdf-forum__composer-footer">
                <span class="gdf-forum__counter" aria-live="polite"><span data-forum-counter>0</span>/500</span>
                <button type="submit" class="gdf-forum__button gdf-forum__button--reply">Reply <span aria-hidden="true">↗</span></button>
            </div>
        </form>
    `;
}

function renderPost(post, core, index) {
    post = managerWithLiveScore(post, core);
    const repliesOpen = core.state.forumExpandedPostIds.has(post.id);
    const repliesLoading = core.state.forumReplyLoadingIds?.has(post.id);
    const replies = core.state.forumReplies[post.id] || [];
    const ownId = core.state.currentUserId;
    const isSelf = Boolean(ownId && post.authorId === ownId);
    const author = post.authorName || 'Manager';
    const replyCount = Number(post.replyCount) || 0;
    const searchableText = `${author} ${post.text}`.toLowerCase();
    return `
        <article class="gdf-forum__post ${isSelf ? 'gdf-forum__post--self' : 'gdf-forum__post--other'}"
            style="animation-delay:${Math.min(index, 8) * 35}ms"
            data-forum-post data-search="${escapeHtml(searchableText)}">
            <div class="gdf-forum__post-head">
                <span class="gdf-forum__avatar" aria-hidden="true">${escapeHtml(managerInitials(author))}</span>
                <div class="gdf-forum__author">
                    <strong>${escapeHtml(author)}</strong>
                    <span>${escapeHtml(formatManagerStats(post))}</span>
                </div>
                <time>${escapeHtml(new Date(post.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }))}</time>
            </div>
            <p class="gdf-forum__post-copy">${escapeHtml(post.text)}</p>
            <div class="gdf-forum__post-actions">
                <button type="button" class="gdf-forum__text-action" data-action="forum-replies"
                    data-post-id="${escapeHtml(post.id)}" aria-expanded="${repliesOpen}">
                    <span aria-hidden="true">${repliesOpen ? '⌃' : '↳'}</span>
                    ${repliesOpen ? 'Close thread' : 'Open thread'}
                    <span class="gdf-forum__reply-count">${replyCount}</span>
                </button>
                ${post.authorId && post.authorId !== ownId ? `
                    <button type="button" class="gdf-forum__text-action" data-action="challenge-manager"
                        data-user-id="${escapeHtml(post.authorId)}" data-post-id="${escapeHtml(post.id)}">
                        Challenge this manager <span aria-hidden="true">→</span>
                    </button>
                ` : ''}
            </div>
            ${repliesOpen ? `
                <div class="gdf-forum__thread" aria-label="Replies to ${escapeHtml(author)}">
                    ${repliesLoading
                        ? '<p class="gdf-forum__thread-state" role="status">Opening the touchline thread…</p>'
                        : replies.length
                            ? replies.map((reply, replyIndex) => renderReply(reply, post.id, core, replyIndex)).join('')
                            : '<p class="gdf-forum__thread-state">No replies yet. Make the opening move.</p>'}
                    ${renderReplyComposer(post.id)}
                </div>
            ` : ''}
        </article>
    `;
}

function renderPitchGraphic() {
    return `
        <svg class="gdf-forum__pitch" viewBox="0 0 280 170" fill="none" aria-hidden="true">
            <rect x="20" y="12" width="240" height="146" rx="6" />
            <path d="M140 12v146M20 51h34v68H20m240-68h-34v68h34" />
            <circle cx="140" cy="85" r="29" />
            <circle class="gdf-forum__pitch-dot" cx="140" cy="85" r="5" />
            <circle class="gdf-forum__pitch-dot" cx="85" cy="65" r="5" />
            <circle class="gdf-forum__pitch-dot" cx="196" cy="105" r="5" />
            <path class="gdf-forum__pitch-run" d="m91 67 40 15m15 3 43 17" />
        </svg>
    `;
}

export function setForumSearchQuery(query) {
    forumSearchQuery = String(query || '').trim().toLowerCase();
    const posts = [...document.querySelectorAll('[data-forum-post]')];
    let visibleCount = 0;
    posts.forEach((post) => {
        const matches = post.dataset.search.includes(forumSearchQuery);
        post.hidden = !matches;
        if (matches) visibleCount += 1;
    });
    const count = document.querySelector('[data-forum-result-count]');
    if (count) count.textContent = String(visibleCount);
    const empty = document.querySelector('[data-forum-no-results]');
    if (empty) empty.hidden = posts.length === 0 || visibleCount > 0;
}

export function renderForumRoute(core) {
    const activeRoom = core.state.forumRoom;
    const activeConfig = ROOMS.find((room) => room.id === activeRoom) || ROOMS[0];
    const messages = core.state.chat.filter((entry) => entry.room === activeRoom);
    const visibleMessages = forumSearchQuery
        ? messages.filter((post) => `${post.authorName || 'Manager'} ${post.text || ''}`.toLowerCase().includes(forumSearchQuery))
        : messages;
    const currentManager = core.state.communityManagers.find((entry) => entry.id === core.state.currentUserId)
        || core.getCommunityLeaderboard().find((entry) => entry.id === core.state.currentUserId);

    return `
        <section class="gdf-forum" aria-labelledby="forumTitle">
            <header class="gdf-forum__hero gdf-forum__surface">
                <div class="gdf-forum__hero-copy">
                    <p class="gdf-forum__eyebrow"><span class="gdf-forum__signal" aria-hidden="true"></span> The touchline · manager community</p>
                    <h2 id="forumTitle">Say it with your chest.</h2>
                    <p>Every fixture has a story. Bring your read, back your picks, and let the room answer.</p>
                    <div class="gdf-forum__hero-tags">
                        <span>One room · all managers</span>
                        <span>One gameweek at a time</span>
                        <span>All managers welcome</span>
                    </div>
                </div>
                <div class="gdf-forum__graphic" aria-hidden="true">
                    ${renderPitchGraphic()}
                    <span class="gdf-forum__graphic-label">READ THE GAME</span>
                </div>
                <div class="gdf-forum__hero-stamp" aria-hidden="true"><span>G</span><small>GD<br>FANTASY</small></div>
            </header>

            <div class="gdf-forum__layout">
                <main class="gdf-forum__main">
                    <section class="gdf-forum__surface gdf-forum__room" aria-label="Forum room">
                        <div class="gdf-forum__section-head">
                            <div>
                                <p class="gdf-forum__eyebrow">Choose your stand</p>
                                <h3>Find your room</h3>
                            </div>
                            <span class="gdf-forum__gameweek">${escapeHtml(core.state.leaderboardGameweekName || 'Gameweek in play')}</span>
                        </div>
                        <div class="gdf-forum__rooms" role="tablist" aria-label="Forum room">
                            ${ROOMS.map((room) => {
                                const selected = room.id === activeRoom;
                                return `
                                    <button type="button" class="gdf-forum__room-tab ${selected ? 'is-active' : ''}"
                                        role="tab" aria-selected="${selected}" tabindex="${selected ? '0' : '-1'}"
                                        data-action="set-room" data-room="${escapeHtml(room.id)}">
                                        <span class="gdf-forum__room-icon" aria-hidden="true">${escapeHtml(room.icon)}</span>
                                        <span><strong>${escapeHtml(room.short)}</strong><small>${escapeHtml(room.hint)}</small></span>
                                    </button>
                                `;
                            }).join('')}
                        </div>
                    </section>

                    <section class="gdf-forum__surface gdf-forum__conversation" aria-labelledby="activeRoomTitle">
                        <div class="gdf-forum__section-head gdf-forum__conversation-head">
                            <div>
                                <p class="gdf-forum__eyebrow">You’re in</p>
                                <h3 id="activeRoomTitle">${escapeHtml(activeConfig.label)}</h3>
                                <p class="gdf-forum__room-hint">${escapeHtml(activeConfig.hint)}</p>
                            </div>
                            <label class="gdf-forum__search">
                                <span class="visually-hidden">Search posts in this room</span>
                                <span aria-hidden="true">⌕</span>
                                <input type="search" data-action="forum-search" value="${escapeHtml(forumSearchQuery)}"
                                    maxlength="80" placeholder="Find a take…" autocomplete="off">
                                <button type="button" data-action="clear-forum-search" aria-label="Clear search" ${forumSearchQuery ? '' : 'hidden'}>×</button>
                            </label>
                        </div>

                        ${core.state.forumError ? `<p class="gdf-forum__error" role="alert">${escapeHtml(core.state.forumError)}</p>` : ''}

                        <form class="gdf-forum__composer" data-action="forum-form">
                            <div class="gdf-forum__composer-top">
                                <span class="gdf-forum__avatar gdf-forum__avatar--composer" aria-hidden="true">${escapeHtml(managerInitials(currentManager?.displayName || currentManager?.name || 'GDF'))}</span>
                                <div><strong>Drop your matchday read</strong><span>Good calls age well. Get yours on the board.</span></div>
                            </div>
                            <label class="visually-hidden" for="forum-new-post">Write a forum post</label>
                            <textarea id="forum-new-post" name="message" data-forum-message maxlength="500" rows="3"
                                placeholder="What are you seeing that the rest of the room might be missing?" required></textarea>
                            <div class="gdf-forum__composer-footer">
                                <span class="gdf-forum__counter"><span data-forum-counter>0</span>/500 characters</span>
                                <button type="submit" class="gdf-forum__button">Post your take <span aria-hidden="true">↗</span></button>
                            </div>
                        </form>

                        <div class="gdf-forum__feed-head">
                            <h4>On the touchline <span class="gdf-forum__feed-count" data-forum-result-count>${visibleMessages.length}</span></h4>
                            <span>${messages.length ? 'Fresh from the room' : 'The first word is yours'}</span>
                        </div>
                        <div class="gdf-forum__feed" aria-live="polite" aria-busy="${Boolean(core.state.forumLoading)}">
                            ${core.state.forumLoading && !visibleMessages.length
                                ? '<p class="gdf-forum__thread-state" role="status">Getting the room ready…</p>'
                                : visibleMessages.length
                                    ? visibleMessages.map((post, index) => renderPost(post, core, index)).join('')
                                    : forumSearchQuery
                                        ? ''
                                        : '<div class="gdf-forum__empty"><span aria-hidden="true">✳</span><strong>Quiet before kickoff.</strong><p>Start the first thread and set the tone for this room.</p></div>'}
                        </div>
                        <div class="gdf-forum__empty gdf-forum__empty--search" data-forum-no-results ${!forumSearchQuery || visibleMessages.length ? 'hidden' : ''}>
                            <span aria-hidden="true">⌕</span><strong>No matching takes.</strong><p>Try another name or phrase.</p>
                        </div>
                    </section>
                </main>

                <aside class="gdf-forum__aside">
                    <section class="gdf-forum__surface gdf-forum__aside-card">
                        <p class="gdf-forum__eyebrow">Matchday rhythm</p>
                        <h3>Bring the take.<br>Respect the game.</h3>
                        <ul class="gdf-forum__guidelines">
                            <li><span>01</span><p>Back your call with the football, not the noise.</p></li>
                            <li><span>02</span><p>Reply to the manager, not just the scoreline.</p></li>
                            <li><span>03</span><p>Good rivalry keeps the room better for everyone.</p></li>
                        </ul>
                        <div class="gdf-forum__room-note"><span aria-hidden="true">${escapeHtml(activeConfig.icon)}</span><p><strong>${escapeHtml(activeConfig.label)}</strong><br>${escapeHtml(activeConfig.hint)}</p></div>
                    </section>
                    <section class="gdf-forum__surface gdf-forum__aside-card gdf-forum__standings">
                        <p class="gdf-forum__eyebrow">The table talks</p>
                        <h3>Rank & gameweek form</h3>
                        <p>Standings use confirmed starting XIs and official FPL points, with captain points doubled. Bench substitutions are not included.</p>
                        ${core.state.leaderboardError
                            ? `<p class="gdf-forum__error" role="alert">Standings could not be loaded: ${escapeHtml(core.state.leaderboardError)}</p>`
                            : `<a href="#leaderboard" class="gdf-forum__standings-link">View the league table <span aria-hidden="true">→</span></a>`}
                    </section>
                    <section class="gdf-forum__surface gdf-forum__aside-card" aria-labelledby="gdfManagersTitle">
                        <p class="gdf-forum__eyebrow">In the community</p>
                        <h3 id="gdfManagersTitle">Registered managers</h3>
                        ${core.state.communityManagersError
                            ? `<p class="gdf-forum__error" role="alert">Manager list unavailable: ${escapeHtml(core.state.communityManagersError)}</p>`
                            : `<ul class="gdf-forum__manager-list">${core.state.communityManagers.map((manager) => `
                                <li><span class="gdf-forum__avatar gdf-forum__avatar--small" aria-hidden="true">${escapeHtml(managerInitials(manager.displayName))}</span>
                                    <span>${escapeHtml(manager.displayName)}${manager.id === core.state.currentUserId ? ' · You' : ''}</span></li>
                            `).join('') || '<li>No registered managers found.</li>'}</ul>`}
                    </section>
                </aside>
            </div>
        </section>
    `;
}
