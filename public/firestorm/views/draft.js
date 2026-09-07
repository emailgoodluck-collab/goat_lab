import { renderNexusRoute } from './nexus.js';

export function renderDraftRoute(core) {
    return `
        <section class="draft-stack" aria-labelledby="draftWorkspaceTitle">
            <header class="route-intro">
                <p class="eyebrow">Fantasy workspace</p>
                <h2 id="draftWorkspaceTitle">Build your matchday squad</h2>
                <p>Select players, shape the formation, and assign a captain. Standings stay in the separate Leaderboard workspace.</p>
            </header>
            ${renderNexusRoute(core)}
        </section>
    `;
}
