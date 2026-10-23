import assert from "node:assert/strict";
import test from "node:test";
import { renderChallengeRoute } from "../public/firestorm/views/challenge.js";

test("challenge lobbies render the actual weekly and monthly scored standings", () => {
  const markup = renderChallengeRoute({
    state: {
      challengeRequests: { incoming: [], outgoing: [] },
      challengeError: "",
      challengeStandings: {
        weekly: {
          gameweekName: "Gameweek 8",
          isFinal: false,
          rankings: [
            { name: "Weekly leader", managerRank: 1, weeklyPoints: 72 },
          ],
        },
        monthly: {
          periodLabel: "October 2026 (UTC)",
          gameweeks: [{ gameweek: 7 }, { gameweek: 8 }],
          rankings: [
            { name: "Monthly leader", managerRank: 1, totalPoints: 128, gameweeksPlayed: 2 },
          ],
        },
      },
      challengeStandingsError: "",
    },
  });

  assert.match(markup, /Gameweek 8 · Live standings/);
  assert.match(markup, /Weekly leader/);
  assert.match(markup, /72 points/);
  assert.match(markup, /October 2026 \(UTC\) · 2 scored gameweeks/);
  assert.match(markup, /Monthly leader/);
  assert.match(markup, /128 points/);
  assert.doesNotMatch(markup, /\$\d+ entry|Prize pool|registration and standings are not currently available/i);
  assert.doesNotMatch(markup, /data-route="leaderboard"/);
});

test("challenge lobbies show an accurate empty state when no official scores exist", () => {
  const markup = renderChallengeRoute({
    state: {
      challengeRequests: { incoming: [], outgoing: [] },
      challengeError: "",
      challengeStandings: {
        weekly: { gameweekName: "Gameweek 1", isFinal: false, rankings: [] },
        monthly: { periodLabel: "October 2026 (UTC)", gameweeks: [], rankings: [] },
      },
      challengeStandingsError: "",
    },
  });

  assert.match(markup, /No confirmed manager lineups have scored in this gameweek yet\./);
  assert.match(markup, /No archived manager scores are recorded for this calendar month yet\./);
});
