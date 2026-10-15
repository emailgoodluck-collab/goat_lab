import assert from "node:assert/strict";
import test from "node:test";
import { renderHistoryRoute } from "../public/firestorm/views/history.js";

test("history view sorts official scores and clearly separates them from manager results", () => {
  const markup = renderHistoryRoute({
    state: {
      archiveGameweeks: [{ gameweek: 5, gameweekName: "Gameweek 5", playerCount: 2 }],
      archiveSelectedGameweek: 5,
      archiveScores: [
        { fplPlayerId: 22, totalPoints: 4 },
        { fplPlayerId: 11, totalPoints: 9 },
      ],
      archiveError: "",
      archiveLoading: false,
    },
  });

  assert.ok(markup.indexOf("FPL player 11") < markup.indexOf("FPL player 22"));
  assert.match(markup, /Official player points only/);
  assert.match(markup, /historical Goal Diggers lineups/);
});

test("history view escapes errors and handles empty archives", () => {
  const markup = renderHistoryRoute({
    state: {
      archiveGameweeks: [],
      archiveSelectedGameweek: null,
      archiveScores: [],
      archiveError: "<script>alert(1)</script>",
      archiveLoading: false,
    },
  });

  assert.match(markup, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(markup, /<script>alert\(1\)<\/script>/);
});
