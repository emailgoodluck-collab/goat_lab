export function renderChallengeRoute(core) {
    const leaders = core.getCommunityLeaderboard(6);
    return `
        <section class="challenge-stage">
            <div class="route-panel">
                <p class="eyebrow">Head to head</p>
                <h2>Gameweek rivals</h2>
                <p class="challenge-stage__copy">Pick a manager to frame a direct fantasy matchup. Settlement remains unavailable until the secured backend is connected.</p>
                <div class="challenge-matchup"><strong>Your XI</strong><span>vs</span><strong>Open rival</strong></div>
            </div>
            <div class="challenge-opponents">
                ${leaders.map((user) => `<button type="button" class="challenge-opponent" data-action="focus-community-user" data-user-id="${user.id}"><strong>${user.name}</strong><span>${user.weeklyPoints} GW points</span></button>`).join('')}
            </div>
        </section>
    `;
}
