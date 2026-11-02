import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateManagerGameweekScores,
  calculateChallengeLineupPoints,
  rankManagerGameweekScores,
  rankMonthlyManagerScores,
  resolveChallengeScore,
  selectChallengeGameweek,
  selectFantasyPickGameweek,
  createFantasyGameweekContext,
  selectFantasyMonthGameweeks,
  selectRecentCompletedGameweeks,
  getOfficialGameweekScores,
} from "../dist/fantasy-scoring.js";

test("scores confirmed starters using official points and doubles the captain", () => {
  const scores = calculateManagerGameweekScores([
    { userId: "manager-a", playerId: "p1", fplPlayerId: 1, isCaptain: true },
    { userId: "manager-a", playerId: "p2", fplPlayerId: 2, isCaptain: false },
    { userId: "manager-b", playerId: "p3", fplPlayerId: 3, isCaptain: false },
  ], new Map([[1, 8], [2, 2], [3, 19]]));

  assert.deepEqual(scores, [
    { userId: "manager-b", weeklyPoints: 19 },
    { userId: "manager-a", weeklyPoints: 18 },
  ]);
});

test("keeps negative official player points and produces deterministic ties", () => {
  const scores = calculateManagerGameweekScores([
    { userId: "manager-b", playerId: "p1", fplPlayerId: 1, isCaptain: false },
    { userId: "manager-a", playerId: "p2", fplPlayerId: 2, isCaptain: false },
    { userId: "manager-c", playerId: "p3", fplPlayerId: 3, isCaptain: false },
  ], new Map([[1, -2], [2, -2], [3, 0]]));

  assert.deepEqual(scores, [
    { userId: "manager-c", weeklyPoints: 0 },
    { userId: "manager-a", weeklyPoints: -2 },
    { userId: "manager-b", weeklyPoints: -2 },
  ]);
});

test("assigns equal points the same competition rank", () => {
  const scores = calculateManagerGameweekScores([
    { userId: "manager-a", playerId: "p1", fplPlayerId: 1, isCaptain: false },
    { userId: "manager-b", playerId: "p2", fplPlayerId: 2, isCaptain: false },
    { userId: "manager-c", playerId: "p3", fplPlayerId: 3, isCaptain: false },
  ], new Map([[1, 9], [2, 9], [3, 4]]));
  const rankings = rankManagerGameweekScores(scores);

  assert.deepEqual(rankings, [
    { userId: "manager-a", weeklyPoints: 9, managerRank: 1 },
    { userId: "manager-b", weeklyPoints: 9, managerRank: 1 },
    { userId: "manager-c", weeklyPoints: 4, managerRank: 3 },
  ]);
});

test("aggregates monthly manager points across scored gameweeks with dense ranking", () => {
  assert.deepEqual(rankMonthlyManagerScores([
    [
      { userId: "manager-a", weeklyPoints: 50 },
      { userId: "manager-b", weeklyPoints: 45 },
    ],
    [
      { userId: "manager-a", weeklyPoints: 5 },
      { userId: "manager-b", weeklyPoints: 10 },
      { userId: "manager-c", weeklyPoints: 60 },
    ],
  ]), [
    { userId: "manager-c", managerRank: 1, totalPoints: 60, gameweeksPlayed: 1 },
    { userId: "manager-a", managerRank: 2, totalPoints: 55, gameweeksPlayed: 2 },
    { userId: "manager-b", managerRank: 2, totalPoints: 55, gameweeksPlayed: 2 },
  ]);
});

test("selects monthly competition gameweeks by official UTC deadline", () => {
  const events = [
    { id: 3, name: "Gameweek 3", is_current: false, finished: true, deadline_time: "2026-10-01T00:00:00Z" },
    { id: 2, name: "Gameweek 2", is_current: false, finished: true, deadline_time: "2026-09-30T23:59:00Z" },
    { id: 4, name: "Gameweek 4", is_current: false, finished: false, deadline_time: "invalid-date" },
    { id: 5, name: "Gameweek 5", is_current: false, finished: false },
  ];

  assert.deepEqual(
    selectFantasyMonthGameweeks(events, new Date("2026-10-15T12:00:00Z")).map(({ id }) => id),
    [3],
  );
});

test("rejects missing official points instead of silently publishing an incomplete score", () => {
  assert.throws(
    () => calculateManagerGameweekScores([
      { userId: "manager-a", playerId: "p1", fplPlayerId: 1, isCaptain: true },
    ], new Map()),
    /Missing official gameweek points/,
  );
});

test("does not declare a challenge winner until the official gameweek is final", () => {
  assert.deepEqual(resolveChallengeScore(5, "Gameweek 5", false, 42, 35), {
    gameweek: 5,
    gameweekName: "Gameweek 5",
    challengerPoints: 42,
    targetPoints: 35,
    result: "live",
  });
});

test("resolves challenge win, loss, draw, and missing-score states", () => {
  assert.equal(resolveChallengeScore(5, "Gameweek 5", true, 42, 35).result, "won");
  assert.equal(resolveChallengeScore(5, "Gameweek 5", true, 35, 42).result, "lost");
  assert.equal(resolveChallengeScore(5, "Gameweek 5", true, 35, 35).result, "draw");
  assert.equal(resolveChallengeScore(5, "Gameweek 5", true, null, 35).result, "pending");
});

test("scores a challenge lineup with a doubled captain and rejects incomplete official data", () => {
  assert.equal(calculateChallengeLineupPoints([
    { fplPlayerId: 101, isCaptain: true },
    { fplPlayerId: 102, isCaptain: false },
  ], new Map([[101, 5], [102, -2]])), 8);
  assert.throws(() => calculateChallengeLineupPoints([
    { fplPlayerId: 999, isCaptain: false },
  ], new Map()), /Missing official gameweek points/);
});

test("new challenges target the upcoming gameweek when the current week has finished", () => {
  const current = { id: 5, name: "Gameweek 5", is_current: true, finished: true, is_next: false };
  const next = { id: 6, name: "Gameweek 6", is_current: false, finished: false, is_next: true };
  assert.equal(selectChallengeGameweek([current, next]).id, 6);
});

test("gameweek selection moves to the next week after the current deadline", () => {
  const events = [
    {
      id: 8,
      name: "Gameweek 8",
      is_current: true,
      is_next: false,
      finished: false,
      deadline_time: "2026-10-23T17:30:00Z",
    },
    {
      id: 9,
      name: "Gameweek 9",
      is_current: false,
      is_next: true,
      finished: false,
      deadline_time: "2026-10-30T17:30:00Z",
    },
  ];

  assert.equal(selectFantasyPickGameweek(events, new Date("2026-10-20T12:00:00Z")).id, 8);
  assert.equal(selectFantasyPickGameweek(events, new Date("2026-10-24T12:00:00Z")).id, 9);
});

test("uses official adjacent gameweek deadlines to scope legacy current picks", () => {
  const events = [
    { id: 8, name: "Gameweek 8", is_current: true, is_next: false, finished: true, deadline_time: "2026-10-23T17:30:00Z" },
    { id: 9, name: "Gameweek 9", is_current: false, is_next: true, finished: false, deadline_time: "2026-10-30T17:30:00Z" },
  ];

  assert.deepEqual(createFantasyGameweekContext(events, 9).window, {
    gameweekKey: "9",
    previousDeadline: "2026-10-23T17:30:00Z",
    deadline: "2026-10-30T17:30:00Z",
  });
  assert.throws(() => createFantasyGameweekContext(events, 10), /unavailable/);
});

test("selects exactly the most recent completed gameweeks and excludes unfinished weeks", () => {
  const events = Array.from({ length: 9 }, (_, index) => ({
    id: index + 1,
    name: `Gameweek ${index + 1}`,
    is_current: index === 8,
    finished: index < 8,
  }));
  assert.deepEqual(selectRecentCompletedGameweeks(events, 5).map((event) => event.id), [8, 7, 6, 5, 4]);
});

test("rejects a historical import when fewer than the requested completed weeks exist", () => {
  assert.throws(
    () => selectRecentCompletedGameweeks([
      { id: 1, name: "Gameweek 1", is_current: false, finished: true },
    ], 5),
    /only 1 are available/,
  );
});

test("waits for official FPL data checks before treating a finished gameweek as final", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.includes("bootstrap-static")) {
      return {
        ok: true,
        json: async () => ({
          events: [
            { id: 901, name: "Gameweek 901", is_current: false, finished: true, data_checked: false },
            { id: 902, name: "Gameweek 902", is_current: false, finished: true, data_checked: true },
          ],
        }),
      };
    }
    return {
      ok: true,
      json: async () => ({ elements: [{ id: 1, stats: { total_points: 0 } }] }),
    };
  };
  try {
    const [provisional, final] = await Promise.all([
      getOfficialGameweekScores(901),
      getOfficialGameweekScores(902),
    ]);
    assert.equal(provisional.isFinal, false);
    assert.equal(final.isFinal, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
