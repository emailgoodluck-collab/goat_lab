import assert from "node:assert/strict";
import test from "node:test";
import { validateConfirmedSquad, validateSeasonSquad, validateSquadAddition } from "../dist/fantasy-rules.js";

function makeSquad() {
    const positions = ["GK", "GK", "DEF", "DEF", "DEF", "DEF", "DEF", "MID", "MID", "MID", "MID", "MID", "FW", "FW", "FW"];
    return positions.map((position, index) => ({
        id: `player_${index + 1}`,
        position,
        team: `TEAM_${Math.floor(index / 3)}`,
        price: 10,
    }));
}

test("accepts a complete squad and a valid 3-4-3 starting XI", () => {
    const squad = makeSquad();
    const starters = squad.slice(0, 1)
        .concat(squad.slice(2, 5), squad.slice(7, 11), squad.slice(12, 15))
        .map((player) => player.id);

    assert.equal(validateConfirmedSquad(squad, starters, "3-4-3", starters[0]), null);
});

test("rejects over-budget and position-limit additions", () => {
    const squad = makeSquad().slice(0, 2);
    assert.equal(validateSquadAddition(squad, { ...makeSquad()[2], id: "player_new", price: 191 }), "budget_exceeded");
    assert.equal(validateSquadAddition(squad, { ...makeSquad()[0], id: "player_new" }), "position_limit_reached");
});

test("rejects a fourth player from the same club", () => {
    const squad = makeSquad().slice(0, 3);
    assert.equal(validateSquadAddition(squad, {
        id: "player_new",
        position: "DEF",
        team: squad[0].team,
        price: 10,
    }), "team_limit_reached");
});

test("rejects a starting XI that does not match its formation", () => {
    const squad = makeSquad();
    const starters = squad.slice(0, 1)
        .concat(squad.slice(2, 6), squad.slice(7, 11), squad.slice(12, 14))
        .map((player) => player.id);

    assert.equal(validateConfirmedSquad(squad, starters, "3-4-3", starters[0]), "invalid_starting_xi");
});

test("rejects a captain who is not in the starting XI", () => {
    const squad = makeSquad();
    const starters = squad.slice(0, 1)
        .concat(squad.slice(2, 5), squad.slice(7, 11), squad.slice(12, 15))
        .map((player) => player.id);

    assert.equal(validateConfirmedSquad(squad, starters, "3-4-3", squad[1].id), "captain_must_start");
});

test("validates the season roster independently from a weekly starting XI", () => {
    assert.equal(validateSeasonSquad(makeSquad()), null);
    assert.equal(validateSeasonSquad(makeSquad().slice(0, 14)), "invalid_squad_composition");
});
