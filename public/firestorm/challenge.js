export function renderChallengeRoute(core) {
    const leaders = core.getCommunityLeaderboard(6);
    return `
        <section class="challenge-stage">
            <div class="route-panel">
                <p class="eyebrow">Head to head</p>
                <h2>Competition hub</h2>
                <p class="challenge-stage__copy">View weekly and monthly challenge lobbies, incoming challenge messages, and active rival requests in the production challenge center.</p>
            </div>
            <div class="challenge-opponents">
                ${leaders.length ? leaders.map((user) => `<button type="button" class="challenge-opponent" data-action="focus-community-user" data-user-id="${user.id}"><strong>${user.name}</strong><span>${user.weeklyPoints} points this week</span></button>`).join('') : '<p class="forum-empty">No active managers are available yet.</p>'}
            </div>
        </section>
    `;
}
