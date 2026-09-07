import { escapeHtml } from '../ui.js';

export function renderArcadeRoute(core) {
    const { score, streak, round, answers } = core.state.arcade;
    const answeredCount = Object.keys(answers).length;

    return `
        <section class="route-grid route-grid--arcade">
            <article class="route-panel route-panel--wide">
                <div class="route-panel__head">
                    <div>
                        <p class="eyebrow">Gamified box</p>
                        <h2>The Arcade</h2>
                    </div>
                    <span class="panel-badge">Round ${round}</span>
                </div>

                <div class="metric-grid metric-grid--arcade">
                    <div><span>Score</span><strong>${score}</strong></div>
                    <div><span>Streak</span><strong>${streak}</strong></div>
                    <div><span>Answered</span><strong>${answeredCount}/${core.ARCADE_QUESTIONS.length}</strong></div>
                </div>

                <div class="arcade-list">
                    ${core.ARCADE_QUESTIONS.map((question) => {
                        const answer = answers[question.id];
                        return `
                            <article class="arcade-card ${answer ? 'is-answered' : ''}">
                                <div class="arcade-card__head">
                                    <h3>${escapeHtml(question.prompt)}</h3>
                                    ${answer ? '<span class="panel-caption">Locked</span>' : ''}
                                </div>
                                <div class="choice-grid">
                                    ${question.choices.map((choice) => `
                                        <button type="button" class="choice-btn ${answer?.choiceId === choice.id ? 'is-selected' : ''}" ${answer ? 'disabled' : ''} data-action="answer-arcade" data-question-id="${escapeHtml(question.id)}" data-choice-id="${escapeHtml(choice.id)}">
                                            ${escapeHtml(choice.label)}
                                        </button>
                                    `).join('')}
                                </div>
                            </article>
                        `;
                    }).join('')}
                </div>
            </article>

            <aside class="route-stack">
                <article class="route-panel">
                    <div class="route-panel__head">
                        <div>
                            <p class="eyebrow">Ruleset</p>
                            <h2>Retention loop</h2>
                        </div>
                    </div>
                    <div class="empty-state">
                        Answer all prompts to boost the local streak, then reset whenever you want a clean run.
                    </div>
                    <button type="button" class="action-btn action-btn--ghost" data-action="reset-arcade">Reset arcade</button>
                </article>
            </aside>
        </section>
    `;
}
