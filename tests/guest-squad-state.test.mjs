import assert from "node:assert/strict";
import test from "node:test";
import { normalizeGame, restoreGuestSquad } from "../public/firestorm/guest-squad-state.js";

const players = [
  ["gk1", "GK"], ["gk2", "GK"],
  ["def1", "DEF"], ["def2", "DEF"], ["def3", "DEF"], ["def4", "DEF"], ["def5", "DEF"],
  ["mid1", "MID"], ["mid2", "MID"], ["mid3", "MID"], ["mid4", "MID"], ["mid5", "MID"],
  ["fw1", "FW"], ["fw2", "FW"], ["fw3", "FW"],
].map(([id, position]) => ({ id, position, team: id, price: 5, draftedBy: null, status: "available" }));

test("restores a guest squad, lock, formation, starters, captain, and confirmed pick", () => {
  const playerIds = players.map((player) => player.id);
  const startingPlayerIds = ["gk1", "def1", "def2", "def3", "mid1", "mid2", "mid3", "mid4", "fw1", "fw2", "fw3"];
  const saved = {
    playerIds,
    startingPlayerIds,
    game: { formation: "3-4-3", captainId: "gk1", freeTransfers: 0, transferHits: 2 },
    rosterLock: { seasonKey: "2026/27", confirmedAt: "2026-10-14T00:00:00.000Z" },
    gameweekPick: { startingPlayerIds, status: "confirmed" },
    autoPickUsed: true,
  };

  const restored = restoreGuestSquad(saved, players, "guest_1");

  assert.deepEqual([...restored.selectedIds], playerIds);
  assert.deepEqual(restored.startingIds, startingPlayerIds);
  assert.equal(restored.game.formation, "3-4-3");
  assert.equal(restored.game.captainId, "gk1");
  assert.equal(restored.rosterLock.localOnly, true);
  assert.equal(restored.gameweekPick.status, "confirmed");
  assert.equal(restored.autoPickUsed, true);
  assert.equal(restored.players.filter((player) => player.draftedBy === "guest_1").length, 15);
});

test("drops roster locks when saved player IDs are no longer in the registry", () => {
  const restored = restoreGuestSquad({
    playerIds: players.map((player) => player.id),
    startingPlayerIds: [],
    rosterLock: { confirmedAt: "2026-10-14T00:00:00.000Z" },
  }, players.slice(1), "guest_1");

  assert.equal(restored.selectedIds.size, 14);
  assert.equal(restored.rosterLock, null);
});

test("normalizes unsupported guest formations and clamps transfer counters", () => {
  assert.deepEqual(normalizeGame({
    formation: "invalid",
    captainId: "captain",
    freeTransfers: 99,
    transferHits: -2,
  }), {
    formation: "3-4-3",
    captainId: "captain",
    freeTransfers: 5,
    transferHits: 0,
  });
});
