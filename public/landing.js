const countdown = document.getElementById('gameweekCountdown');
const lockLabel = document.getElementById('gameweekLockLabel');
const signup = document.getElementById('launchSignup');
const signupStatus = document.getElementById('signupStatus');
const newsFeed = document.getElementById('newsFeed');
const API_BASE = String(window.__FANTASY_API_BASE__ || '/api').replace(/\/+$/, '');

let lockAt = null;

async function loadSeasonStatus() {
    try {
        const response = await fetch(`${API_BASE}/fantasy/season-status`);
        const payload = await response.json();
        if (payload?.nextLockAt && !Number.isNaN(Date.parse(payload.nextLockAt))) {
            lockAt = new Date(payload.nextLockAt);
        }
        if (lockLabel && payload?.currentSeason) {
            lockLabel.textContent = `Season ${payload.currentSeason} · ${payload.source === 'configured' ? 'configured lock' : 'live server lock'}`;
        }
    } catch (_error) {
        const target = new Date();
        target.setHours(18, 30, 0, 0);
        const daysUntilFriday = (5 - target.getDay() + 7) % 7 || 7;
        target.setDate(target.getDate() + daysUntilFriday);
        lockAt = target;
    }
}

function renderCountdown() {
    if (!lockAt) return;
    const delta = Math.max(0, lockAt.getTime() - Date.now());
    const days = Math.floor(delta / 86_400_000);
    const hours = Math.floor((delta % 86_400_000) / 3_600_000);
    const minutes = Math.floor((delta % 3_600_000) / 60_000);
    const seconds = Math.floor((delta % 60_000) / 1_000);
    if (countdown) countdown.textContent = `${days}d ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    if (lockLabel) lockLabel.textContent = `Lock: ${lockAt.toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`;
}

await loadSeasonStatus();
renderCountdown();
window.setInterval(renderCountdown, 1_000);

signup?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = new FormData(signup).get('email');
    signupStatus.textContent = 'Requesting confirmation...';
    try {
        const response = await fetch(`${API_BASE}/launch/subscribe`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) });
        if (!response.ok) throw new Error('signup unavailable');
        signupStatus.textContent = 'Check your inbox to confirm your place.';
        signup.reset();
    } catch (_error) {
        signupStatus.textContent = 'Signups are not connected yet. Please try again shortly.';
    }
});

function articleMarkup(article) {
    const title = String(article.title || 'Untitled update').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
    const source = String(article.source || 'Sports feed').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
    return `<a href="${article.url}" target="_blank" rel="noreferrer"><span>${source}</span><strong>${title}</strong></a>`;
}

async function loadNews() {
    try {
        const response = await fetch(`${API_BASE}/news`);
        const payload = await response.json();
        if (!response.ok || !payload.articles?.length) throw new Error('feed unavailable');
        newsFeed.innerHTML = payload.articles.slice(0, 6).map(articleMarkup).join('');
    } catch (_error) {
        newsFeed.innerHTML = '<p>The newswire is awaiting its configured source.</p>';
    }
}
loadNews();
