export function escapeHtml(value) {
    return String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
}

export function formatMoney(value) {
    const amount = Number(value ?? 0);
    return `£${amount.toFixed(1)}m`;
}

export function tierLabel(ovr) {
    const score = Number(ovr ?? 0);
    if (score >= 94) return 'Apex';
    if (score >= 90) return 'Mythic';
    if (score >= 86) return 'Legend';
    if (score >= 82) return 'Elite';
    if (score >= 78) return 'Strategist';
    if (score >= 74) return 'Vanguard';
    if (score >= 70) return 'Challenger';
    if (score >= 64) return 'Contender';
    if (score >= 58) return 'Scout';
    return 'Novice';
}
