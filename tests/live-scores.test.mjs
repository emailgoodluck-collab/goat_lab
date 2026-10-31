import assert from "node:assert/strict";
import test from "node:test";
import { parseArenaFixtures } from "../dist/live-scores.js";

const teams = [
  { id: 1, name: "Arsenal", short_name: "ARS" },
  { id: 2, name: "Chelsea", short_name: "CHE" },
];

test("maps official FPL fixture data to attributed live score cards", () => {
  const result = parseArenaFixtures([
    {
      id: 20,
      event: 9,
      kickoff_time: "2026-10-31T12:30:00Z",
      team_h: 1,
      team_a: 2,
      team_h_score: 2,
      team_a_score: 1,
      minutes: 67,
      started: true,
      finished: false,
    },
  ], 9, teams);

  assert.deepEqual(result, [{
    id: 20,
    gameweek: 9,
    kickoffTime: "2026-10-31T12:30:00.000Z",
    homeTeam: "ARS",
    awayTeam: "CHE",
    homeScore: 2,
    awayScore: 1,
    minutes: 67,
    started: true,
    finished: false,
    status: "LIVE · 67'",
  }]);
});

test("keeps scheduled scores empty and labels completed provisional results", () => {
  const result = parseArenaFixtures([
    {
      id: 21,
      event: 9,
      kickoff_time: null,
      team_h: 1,
      team_a: 2,
      team_h_score: null,
      team_a_score: null,
      minutes: 0,
      started: false,
      finished: false,
    },
    {
      id: 22,
      event: 9,
      kickoff_time: "2026-10-30T18:00:00Z",
      team_h: 2,
      team_a: 1,
      team_h_score: 1,
      team_a_score: 0,
      minutes: 90,
      started: true,
      finished: true,
      finished_provisional: true,
    },
  ], 9, teams);

  assert.equal(result[0].status, "FT · provisional");
  assert.equal(result[1].status, "Scheduled");
  assert.equal(result[1].homeScore, null);
});

test("rejects invalid official fixture data instead of publishing fabricated scores", () => {
  assert.throws(
    () => parseArenaFixtures([{
      id: 1,
      event: 8,
      kickoff_time: "2026-10-31T12:30:00Z",
      team_h: 1,
      team_a: 2,
      team_h_score: 4,
      team_a_score: 0,
      minutes: 90,
      started: true,
      finished: true,
    }], 9, teams),
    /invalid match data/,
  );
  assert.throws(
    () => parseArenaFixtures([{
      id: 1,
      event: 9,
      kickoff_time: "bad",
      team_h: 1,
      team_a: 2,
      team_h_score: 4,
      team_a_score: 0,
      minutes: 90,
      started: true,
      finished: true,
    }], 9, teams),
    /invalid kickoff time/,
  );
});
