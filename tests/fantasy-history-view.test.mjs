import assert from "node:assert/strict";
import test from "node:test";
import { renderHistoryRoute } from "../public/firestorm/views/history.js";

test("history view shows official player scores and archived manager performance separately", () => {
  const markup = renderHistoryRoute({
    state: {
      archiveGameweeks: [{ gameweek: 5, gameweekName: "Gameweek 5", playerCount: 2 }],
      archiveSelectedGameweek: 5,
      archiveScores: [
        { fplPlayerId: 22, totalPoints: 4 },
        { fplPlayerId: 11, totalPoints: 9 },
      ],
      archiveManagers: [
        { userId: "manager-2", name: "Second", managerRank: 2, weeklyPoints: 55, cumulativePoints: 200 },
        { userId: "manager-1", name: "First", managerRank: 1, weeklyPoints: 70, cumulativePoints: 240 },
      ],
      currentUserId: "manager-1",
      archiveManagerError: "",
      archiveError: "",
      archiveLoading: false,
    },
  });

  assert.ok(markup.indexOf("FPL player 11") < markup.indexOf("FPL player 22"));
  assert.ok(markup.indexOf("First") < markup.indexOf("Second"));
  assert.match(markup, /70 points this week/);
  assert.match(markup, /240 cumulative/);
  assert.match(markup, /captain counted twice/);
});

test("history view escapes errors and handles empty archives", () => {
  const markup = renderHistoryRoute({
    state: {
      archiveGameweeks: [],
      archiveSelectedGameweek: null,
      archiveScores: [],
      archiveManagers: [],
      archiveManagerError: "",
      archiveError: "<script>alert(1)</script>",
      archiveLoading: false,
    },
  });

  assert.match(markup, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(markup, /<script>alert\(1\)<\/script>/);
});
