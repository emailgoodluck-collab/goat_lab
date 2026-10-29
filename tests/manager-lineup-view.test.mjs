import assert from "node:assert/strict";
import test from "node:test";
import { renderLeaderboardRoute } from "../public/firestorm/views/leaderboard.js";
import { renderHistoryRoute } from "../public/firestorm/views/history.js";

test("leaderboard opens a manager's saved formation with starting and bench points", () => {
  const lineup = {
    managerName: "Manager One",
    gameweekName: "Gameweek 9",
    isFinal: true,
    formation: "3-4-3",
    totalPoints: 64,
    players: [
      makePlayer("keeper", "Keeper", "GK", true, false, 4, 4),
      makePlayer("defender-1", "Defender One", "DEF", true, false, 6, 6),
      makePlayer("defender-2", "Defender Two", "DEF", true, false, 5, 5),
      makePlayer("defender-3", "Defender Three", "DEF", true, false, 3, 3),
      makePlayer("midfielder-1", "Captain Midfielder", "MID", true, true, 5, 10),
      makePlayer("midfielder-2", "Midfielder Two", "MID", true, false, 5, 5),
      makePlayer("midfielder-3", "Midfielder Three", "MID", true, false, 5, 5),
      makePlayer("midfielder-4", "Midfielder Four", "MID", true, false, 5, 5),
      makePlayer("forward-1", "Forward One", "FW", true, false, 6, 6),
      makePlayer("forward-2", "Forward Two", "FW", true, false, 5, 5),
      makePlayer("forward-3", "Forward Three", "FW", true, false, 4, 4),
      makePlayer("bench-1", "Bench Keeper", "GK", false, false, 1, 0),
      makePlayer("bench-2", "Bench Defender", "DEF", false, false, 2, 0),
      makePlayer("bench-3", "Bench Midfielder", "MID", false, false, 3, 0),
      makePlayer("bench-4", "Bench Forward", "FW", false, false, 4, 0),
    ],
  };
  const core = {
    state: {
      communityUserId: "manager-1",
      leaderboardGameweekName: "Gameweek 9",
      leaderboardError: "",
      managerLineup: lineup,
      managerLineupLoading: false,
      managerLineupError: "",
    },
    getCommunityLeaderboard: () => [{
      id: "manager-1",
      name: "Manager One",
      weeklyPoints: 64,
      managerRank: 1,
    }],
  };

  const html = renderLeaderboardRoute(core);

  assert.match(html, /data-action="focus-community-user"/);
  assert.match(html, /Manager One's formation/);
  assert.match(html, /Captain Midfielder/);
  assert.match(html, /Bench Forward/);
  assert.match(html, /64 points from the confirmed starting XI/);
  assert.match(html, />C</);
});

test("history manager rows request a saved lineup for the selected numbered week", () => {
  const html = renderHistoryRoute({
    state: {
      archiveGameweeks: [{ gameweek: 9, gameweekName: "Gameweek 9", playerCount: 700 }],
      archiveSelectedGameweek: 9,
      archiveScores: [],
      archiveManagers: [{
        userId: "manager-1",
        name: "Manager One",
        managerRank: 1,
        weeklyPoints: 64,
        cumulativePoints: 120,
      }],
      archiveError: "",
      archiveManagerError: "",
      archiveLoading: false,
      managerLineupGameweek: 9,
      managerLineupUserId: null,
      managerLineup: null,
      managerLineupLoading: false,
      managerLineupError: "",
    },
  });

  assert.match(html, /data-action="focus-manager-lineup"/);
  assert.match(html, /data-user-id="manager-1"/);
  assert.match(html, /data-gameweek="9"/);
});

function makePlayer(playerId, name, position, isStarting, isCaptain, points, countedPoints) {
  return {
    playerId,
    name,
    position,
    team: "CLUB",
    isStarting,
    isCaptain,
    points,
    countedPoints,
  };
}
