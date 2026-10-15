import assert from "node:assert/strict";
import test from "node:test";
import { buildAutoPick, normalizeStartingIds, toggleStartingId } from "../public/firestorm/lineup-selection.js";

const squad = [
    ["gk1", "GK"], ["gk2", "GK"],
    ["def1", "DEF"], ["def2", "DEF"], ["def3", "DEF"], ["def4", "DEF"], ["def5", "DEF"],
    ["mid1", "MID"], ["mid2", "MID"], ["mid3", "MID"], ["mid4", "MID"], ["mid5", "MID"],
    ["fw1", "FW"], ["fw2", "FW"], ["fw3", "FW"],
].map(([id, position]) => ({ id, position }));

test("fills a default starting XI using the selected 3-4-3 formation", () => {
    assert.deepEqual(
        normalizeStartingIds(squad, "3-4-3"),
        ["gk1", "def1", "def2", "def3", "mid1", "mid2", "mid3", "mid4", "fw1", "fw2", "fw3"],
    );
});

test("preserves chosen starters and fills vacancies when formation changes", () => {
    const starters = normalizeStartingIds(squad, "3-4-3");
    const changed = normalizeStartingIds(squad, "4-3-3", starters);

    assert.deepEqual(changed, ["gk1", "def1", "def2", "def3", "mid1", "mid2", "mid3", "fw1", "fw2", "fw3", "def4"]);
});

test("allows a bench player to replace a starter in the same position", () => {
    const initial = normalizeStartingIds(squad, "3-4-3");
    const benched = toggleStartingId(squad, initial, "3-4-3", "def1");
    const promoted = toggleStartingId(squad, benched.startingIds, "3-4-3", "def4");

    assert.equal(benched.error, null);
    assert.equal(promoted.error, null);
    assert.equal(promoted.startingIds.includes("def1"), false);
    assert.equal(promoted.startingIds.includes("def4"), true);
});

test("rejects an extra starter when the formation position slots are full", () => {
    const initial = normalizeStartingIds(squad, "3-4-3");
    const result = toggleStartingId(squad, initial, "3-4-3", "def4");

    assert.match(result.error, /starting slots are filled/);
    assert.deepEqual(result.startingIds, initial);
});

test("auto-picks 15 unique players within position, club, and budget limits", () => {
    const players = makeAutoPickPlayers();
    const squad = buildAutoPick([], players, [], () => 0.5);

    assert.equal(squad.length, 15);
    assert.equal(new Set(squad.map((player) => player.id)).size, 15);
    assert.deepEqual(
        squad.reduce((counts, player) => ({ ...counts, [player.position]: counts[player.position] + 1 }), { GK: 0, DEF: 0, MID: 0, FW: 0 }),
        { GK: 2, DEF: 5, MID: 5, FW: 3 },
    );
    assert.ok(squad.reduce((total, player) => total + player.price, 0) <= 200);
    assert.ok([...new Set(squad.map((player) => player.team))]
        .every((team) => squad.filter((player) => player.team === team).length <= 3));
});

test("auto-pick can regenerate without repeating the previous 15-player squad", () => {
    const first = buildAutoPick([], makeAutoPickPlayers(), [], () => 0.5);
    const previousIds = first.map((player) => player.id);
    const available = makeAutoPickPlayers().map((player) => ({
        ...player,
        draftedBy: previousIds.includes(player.id) ? "manager-1" : null,
    }));
    const second = buildAutoPick([], available, previousIds, () => 0.5);

    assert.ok(second);
    assert.equal(second.length, 15);
    assert.notDeepEqual(
        second.map((player) => player.id).sort(),
        previousIds.sort(),
    );
    assert.equal(new Set(second.map((player) => player.id)).size, 15);
});

function makeAutoPickPlayers() {
    const counts = { GK: 5, DEF: 8, MID: 8, FW: 6 };
    return Object.entries(counts).flatMap(([position, count]) =>
        Array.from({ length: count }, (_, index) => ({
            id: `${position.toLowerCase()}_candidate_${index + 1}`,
            position,
            team: `CLUB_${index % 8}`,
            price: 5 + (index % 4),
        })));
}
