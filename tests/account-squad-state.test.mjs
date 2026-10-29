import assert from "node:assert/strict";
import test from "node:test";
import { clearAccountSquadState } from "../public/firestorm/account-squad-state.js";
import { renderDraftRoute } from "../public/firestorm/views/draft.js";
import { renderLineupRoute } from "../public/firestorm/views/lineup.js";

test("clears the private squad, weekly lineup, formation, and cached state on sign-out", () => {
  const removedKeys = [];
  const state = {
    selectedIds: new Set(["player_1"]),
    startingIds: ["player_1"],
    game: { formation: "4-4-2", captainId: "player_1", freeTransfers: 0, transferHits: 1 },
    gameweekPick: { status: "confirmed" },
    rosterLock: { seasonKey: "2026/27" },
    rosterLockSaving: true,
    autoPicking: true,
    autoPickUsed: true,
    rosterActionError: "failure",
    lineupSaving: true,
    lineupSelectionError: "invalid",
    transferOutId: "player_1",
  };

  clearAccountSquadState(state, { removeItem: (key) => removedKeys.push(key) });

  assert.deepEqual([...state.selectedIds], []);
  assert.deepEqual(state.startingIds, []);
  assert.deepEqual(state.game, { formation: "3-4-3", captainId: null, freeTransfers: 1, transferHits: 0 });
  assert.equal(state.gameweekPick, null);
  assert.equal(state.rosterLock, null);
  assert.equal(state.transferOutId, null);
  assert.deepEqual(removedKeys.sort(), [
    "firestorm.game",
    "firestorm.selectedIds",
    "firestorm.startingIds",
  ]);
});

test("offers browser-local drafting and lineup controls without sign-in", () => {
  const draftCore = makeDraftCore(false);
  const draft = renderDraftRoute(draftCore);

  assert.match(draft, /Local guest draft/);
  assert.match(draft, /separate account-backed squad/);
  assert.match(draft, /data-action="auto-pick-squad"/);
  assert.match(draft, /data-action="lock-season-roster"/);
  assert.match(draft, /data-action="toggle-player"/);
  assert.doesNotMatch(draft, /data-can-select="false"/);

  const lineup = renderLineupRoute(makeLineupCore(false));
  assert.match(lineup, /save the gameweek pick in this browser/);
  assert.match(lineup, /data-action="set-formation"/);
  assert.match(lineup, /data-action="toggle-starting-player"/);
  assert.match(lineup, /data-action="confirm-lineup"/);
  assert.match(lineup, /Save gameweek pick on this device/);
});

test("formation selection renders only the registered squad", () => {
  const squad = Array.from({ length: 15 }, (_, index) => ({
    id: `squad_${index + 1}`,
    name: `Squad player ${index + 1}`,
    position: index === 0 ? "GK" : "DEF",
    team: "ARS",
  }));
  const starters = squad.slice(0, 11);
  const core = {
    state: {
      authenticated: true,
      rosterLock: { seasonKey: "2026/27" },
      game: { formation: "3-4-3", captainId: "squad_1" },
      gameweekPick: null,
      error: null,
      lineupSelectionError: "",
      lineupSaving: false,
      players: [...squad, { id: "lobby_only", name: "Lobby-only player" }],
    },
    getStartingPlayers: () => starters,
    getSelectedPlayers: () => squad,
    getLineupConfirmation: () => null,
    canConfirmLineup: () => true,
    isGameweekLocked: () => false,
    getBudgetRemaining: () => 50,
    getSquadBudget: () => 200,
    renderPitchBoard: () => "<div>Pitch board</div>",
  };

  const lineup = renderLineupRoute(core);

  assert.match(lineup, /15\/15 squad · 11\/11 starting/);
  assert.match(lineup, /Squad player 1/);
  assert.doesNotMatch(lineup, /Lobby-only player/);
});

test("locked gameweek renders its saved player snapshot instead of the changed season squad", () => {
  const core = makeLineupCore(true);
  const savedPlayers = core.getSelectedPlayers().map((player, index) => ({
    ...player,
    id: `saved_${index + 1}`,
    playerId: `saved_${index + 1}`,
    name: `Saved player ${index + 1}`,
  }));
  core.state.gameweekName = "Gameweek 9";
  core.state.gameweekPick = {
    status: "confirmed",
    gameweekKey: "9",
    formation: "3-4-3",
    captainId: "saved_1",
    playerIds: savedPlayers.map((player) => player.playerId),
    startingPlayerIds: savedPlayers.slice(0, 11).map((player) => player.playerId),
    players: savedPlayers,
  };
  core.isGameweekLocked = () => true;
  core.getSelectedPlayers = () => [{
    id: "replacement",
    name: "Current season replacement",
    position: "FW",
    team: "NEW",
  }];
  core.getStartingPlayers = () => [];

  const lineup = renderLineupRoute(core);

  assert.match(lineup, /Your saved formation/);
  assert.match(lineup, /Saved player 1/);
  assert.doesNotMatch(lineup, /Current season replacement/);
  assert.doesNotMatch(lineup, /data-action="confirm-lineup"/);
  assert.doesNotMatch(lineup, /data-action="toggle-starting-player"/);
});

function makeDraftCore(authenticated) {
  const players = [
    { id: "player_1", name: "Test Keeper", position: "GK", team: "ARS", price: 5, stats: { tier: "Tier I" } },
  ];
  return {
    state: {
      authenticated,
      loading: false,
      error: null,
      players,
      query: "",
      filter: "all",
      selectedIds: new Set(),
      guestId: "guest",
      game: { formation: "3-4-3", captainId: null, freeTransfers: 1, transferHits: 0 },
      rosterLock: null,
      transferOutId: null,
      autoPicking: false,
      autoPickUsed: false,
      rosterLockSaving: false,
      rosterActionError: "",
    },
    getActivePlayer: () => players[0],
    getFilteredPlayers: () => players,
    getStartingPlayers: () => [],
    getSelectedPlayers: () => [],
    getBudgetRemaining: () => 200,
    getSquadBudget: () => 200,
    canLockSeasonRoster: () => false,
    renderPlayerCard: (_player, options) => `<article data-can-select="${options.canSelect}" data-action="toggle-player"></article>`,
    renderRadarPanel: () => ({ svg: "", ringCircumference: 0, durabilityOffset: 0, stats: {} }),
    renderPitchBoard: () => "",
  };
}

function makeLineupCore(authenticated) {
  const squad = Array.from({ length: 15 }, (_, index) => ({
    id: `squad_${index + 1}`,
    name: `Squad player ${index + 1}`,
    position: index === 0 ? "GK" : index < 6 ? "DEF" : index < 11 ? "MID" : "FW",
    team: `TEAM_${index}`,
  }));
  return {
    state: {
      authenticated,
      rosterLock: { seasonKey: "2026/27", confirmedAt: "2026-10-14T00:00:00.000Z" },
      game: { formation: "3-4-3", captainId: "squad_1" },
      gameweekPick: null,
      error: null,
      lineupSelectionError: "",
      lineupSaving: false,
    },
    getStartingPlayers: () => squad.slice(0, 11),
    getSelectedPlayers: () => squad,
    getLineupConfirmation: () => null,
    canConfirmLineup: () => true,
    isGameweekLocked: () => false,
    getBudgetRemaining: () => 50,
    getSquadBudget: () => 200,
    renderPitchBoard: () => "<div>Pitch board</div>",
  };
}
