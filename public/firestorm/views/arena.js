export function renderArenaRoute() {
    return `
        <section class="sector-stage sector-stage--arena">
            <div class="sector-stage__signal">Arena Prime</div>
            <h2>Prediction Arena</h2>
            <p>Read the fixture, choose a position, and follow the match signal. Fantasy squads, profiles, and community activity stay in Goal Diggers Fantasy.</p>
            <div class="prediction-grid">
                <article><span>Match signal</span><strong>Northgate v Atlas</strong><em>Kickoff window opens soon</em></article>
                <article><span>Prediction lane</span><strong>Home win</strong><em>Fixture model: 61%</em></article>
                <article><span>Activity</span><strong>Season pulse</strong><em>Prediction space only</em></article>
            </div>
            <button type="button" class="action-btn" data-action="navigate" data-route="fantasy">Enter Goal Diggers Fantasy</button>
        </section>
    `;
}
