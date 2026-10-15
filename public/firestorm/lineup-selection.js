const FORMATIONS = {
    '3-4-3': { GK: 1, DEF: 3, MID: 4, FW: 3 },
    '3-5-2': { GK: 1, DEF: 3, MID: 5, FW: 2 },
    '4-3-3': { GK: 1, DEF: 4, MID: 3, FW: 3 },
    '4-4-2': { GK: 1, DEF: 4, MID: 4, FW: 2 },
    '4-5-1': { GK: 1, DEF: 4, MID: 5, FW: 1 },
    '5-2-3': { GK: 1, DEF: 5, MID: 2, FW: 3 },
    '5-3-2': { GK: 1, DEF: 5, MID: 3, FW: 2 },
    '5-4-1': { GK: 1, DEF: 5, MID: 4, FW: 1 },
};

const SQUAD_LIMITS = { GK: 2, DEF: 5, MID: 5, FW: 3 };
const SQUAD_BUDGET = 200;

export function getFormationLimits(formation) {
    return FORMATIONS[formation] || FORMATIONS['3-4-3'];
}

export function buildAutoPick(fixedPlayers, availablePlayers, previousIds = [], random = Math.random) {
    if (!Array.isArray(fixedPlayers) || !Array.isArray(availablePlayers)) return null;
    const fixedIds = new Set();
    const previous = new Set(previousIds);
    const fixedCounts = { GK: 0, DEF: 0, MID: 0, FW: 0 };
    const teamCounts = new Map();
    let fixedCost = 0;

    for (const player of fixedPlayers) {
        if (!player?.id || !player.team || fixedIds.has(player.id) || !(player.position in SQUAD_LIMITS)
            || !Number.isFinite(Number(player.price)) || Number(player.price) < 0) return null;
        fixedIds.add(player.id);
        fixedCounts[player.position] += 1;
        teamCounts.set(player.team, (teamCounts.get(player.team) || 0) + 1);
        fixedCost += Number(player.price);
    }
    if (fixedPlayers.length > 15
        || fixedCost > SQUAD_BUDGET
        || Object.keys(SQUAD_LIMITS).some((position) => fixedCounts[position] > SQUAD_LIMITS[position])
        || [...teamCounts.values()].some((count) => count > 3)) return null;

    const slots = Object.keys(SQUAD_LIMITS).flatMap((position) =>
        Array.from({ length: SQUAD_LIMITS[position] - fixedCounts[position] }, () => position));
    const candidates = availablePlayers.filter((player) =>
        player?.id && player.team && !fixedIds.has(player.id)
        && (!player.draftedBy || previous.has(player.id))
        && player.position in SQUAD_LIMITS && Number.isFinite(Number(player.price)) && Number(player.price) >= 0);
    const tieBreak = new Map(candidates.map((player) => [player.id, random()]));
    const candidatesByPosition = new Map();
    for (const position of Object.keys(SQUAD_LIMITS)) {
        const positionCandidates = candidates.filter((player) => player.position === position);
        if (positionCandidates.length < SQUAD_LIMITS[position] - fixedCounts[position]) return null;
        candidatesByPosition.set(position, positionCandidates);
    }

    function cheapestCost(position, count, excludedIds, counts) {
        let cost = 0;
        let found = 0;
        const candidatesByPrice = [...candidatesByPosition.get(position)]
            .sort((left, right) => Number(left.price) - Number(right.price));
        for (const player of candidatesByPrice) {
            if (excludedIds.has(player.id) || (counts.get(player.team) || 0) >= 3) continue;
            cost += Number(player.price);
            if (++found === count) return cost;
        }
        return Infinity;
    }

    for (const positionCandidates of candidatesByPosition.values()) {
        positionCandidates.sort((left, right) =>
            (Number(left.price) + tieBreak.get(left.id) * 0.35)
            - (Number(right.price) + tieBreak.get(right.id) * 0.35));
    }
    slots.sort((left, right) =>
        candidatesByPosition.get(left).length - candidatesByPosition.get(right).length);

    function search(excludedId = null) {
        const picked = [];
        const usedIds = new Set(fixedIds);
        if (excludedId && !fixedIds.has(excludedId)) usedIds.add(excludedId);
        const counts = new Map(teamCounts);
        function fill(index, totalCost) {
            if (index === slots.length) return true;
            const remainingByPosition = new Map();
            for (let next = index; next < slots.length; next += 1) {
                const position = slots[next];
                remainingByPosition.set(position, (remainingByPosition.get(position) || 0) + 1);
            }
            let minimumRemainingCost = 0;
            for (const [position, count] of remainingByPosition) {
                minimumRemainingCost += cheapestCost(position, count, usedIds, counts);
            }
            if (totalCost + minimumRemainingCost > SQUAD_BUDGET) return false;

            const position = slots[index];
            for (const player of candidatesByPosition.get(position)) {
                const price = Number(player.price);
                if (usedIds.has(player.id) || (counts.get(player.team) || 0) >= 3
                    || totalCost + price > SQUAD_BUDGET) continue;
                usedIds.add(player.id);
                counts.set(player.team, (counts.get(player.team) || 0) + 1);
                picked.push(player);
                if (fill(index + 1, totalCost + price)) return true;
                picked.pop();
                usedIds.delete(player.id);
                const teamCount = counts.get(player.team) - 1;
                if (teamCount) counts.set(player.team, teamCount);
                else counts.delete(player.team);
            }
            return false;
        }
        return fill(0, fixedCost) ? [...fixedPlayers, ...picked] : null;
    }

    for (const id of previous) {
        const alternative = search(id);
        if (alternative) return alternative;
    }
    const result = search();
    if (result && previous.size === result.length
        && result.every((player) => previous.has(player.id))) return null;
    return result;
}

export function normalizeStartingIds(squad, formation, startingIds = []) {
    const limits = getFormationLimits(formation);
    const squadById = new Map(squad.map((player) => [player.id, player]));
    const normalized = [];
    const counts = { GK: 0, DEF: 0, MID: 0, FW: 0 };
    const seen = new Set();

    for (const id of Array.isArray(startingIds) ? startingIds : []) {
        const player = squadById.get(id);
        if (!player || seen.has(id) || counts[player.position] >= (limits[player.position] || 0)) continue;
        normalized.push(id);
        seen.add(id);
        counts[player.position] += 1;
    }

    for (const player of squad) {
        if (seen.has(player.id) || counts[player.position] >= (limits[player.position] || 0)) continue;
        normalized.push(player.id);
        seen.add(player.id);
        counts[player.position] += 1;
    }

    return normalized;
}

export function toggleStartingId(squad, startingIds, formation, playerId) {
    const player = squad.find((candidate) => candidate.id === playerId);
    if (!player) return { startingIds, error: 'Choose a player in your squad.' };

    if (startingIds.includes(playerId)) {
        return { startingIds: startingIds.filter((id) => id !== playerId), error: null };
    }

    const limits = getFormationLimits(formation);
    const positionCount = startingIds
        .map((id) => squad.find((candidate) => candidate.id === id))
        .filter((candidate) => candidate?.position === player.position)
        .length;
    if (positionCount >= (limits[player.position] || 0)) {
        return {
            startingIds,
            error: `All ${limits[player.position] || 0} ${player.position} starting slots are filled for ${formation}. Bench a starter first.`,
        };
    }

    return { startingIds: [...startingIds, playerId], error: null };
}
