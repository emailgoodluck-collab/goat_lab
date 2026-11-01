import assert from "node:assert/strict";
import test from "node:test";
import {
  isPlayerRegistryStale,
  parseFantasyPlayerNews,
  parseFinishedGameweeks,
  parseNextGameweekDeadline,
} from "../dist/fpl-sync.js";

test("refreshes the official player registry when it is missing, invalid, or older than 15 minutes", () => {
  const now = Date.parse("2026-11-01T20:00:00.000Z");

  assert.equal(isPlayerRegistryStale(null, now), true);
  assert.equal(isPlayerRegistryStale("not-a-date", now), true);
  assert.equal(isPlayerRegistryStale(now - 15 * 60 * 1000, now), true);
  assert.equal(isPlayerRegistryStale(now - 15 * 60 * 1000 + 1, now), false);
  assert.equal(isPlayerRegistryStale(now + 1, now), false);
  assert.equal(isPlayerRegistryStale(now + 5 * 60 * 1000 + 1, now), true);
});

test("uses the official next gameweek and normalizes its deadline to UTC", () => {
  assert.deepEqual(
    parseNextGameweekDeadline({
      events: [
        { id: 7, name: "Gameweek 7", is_next: false, deadline_time: "2026-10-17T10:00:00Z" },
        { id: 8, name: "Gameweek 8", is_next: true, deadline_time: "2026-10-23T17:30:00Z" },
      ],
    }),
    {
      gameweek: 8,
      name: "Gameweek 8",
      deadlineTime: "2026-10-23T17:30:00.000Z",
    },
  );
});

test("rejects bootstrap payloads that do not provide a valid next deadline", () => {
  assert.throws(() => parseNextGameweekDeadline({ events: [] }), /no upcoming gameweek/);
  assert.throws(
    () => parseNextGameweekDeadline({ events: [{ id: 8, is_next: true, deadline_time: "soon" }] }),
    /invalid deadline/,
  );
});

test("returns only valid official finished gameweeks in ascending order", () => {
  assert.deepEqual(
    parseFinishedGameweeks({
      events: [
        { id: 9, finished: true, deadline_time: "2026-10-30T10:00:00Z" },
        { id: 8, finished: true, deadline_time: "2026-10-23T10:00:00Z" },
        { id: 10, finished: false, deadline_time: "2026-11-06T10:00:00Z" },
      ],
    }),
    [
      { gameweek: 8, deadlineTime: "2026-10-23T10:00:00.000Z" },
      { gameweek: 9, deadlineTime: "2026-10-30T10:00:00.000Z" },
    ],
  );
});

test("rejects malformed official finished gameweeks", () => {
  assert.throws(() => parseFinishedGameweeks({ events: {} }), /missing events/);
  assert.throws(
    () => parseFinishedGameweeks({ events: [{ id: 0, finished: true, deadline_time: "2026-10-23T10:00:00Z" }] }),
    /invalid identifier/,
  );
});

test("parses attributed official player updates and sorts newest first", () => {
  assert.deepEqual(
    parseFantasyPlayerNews({
      elements: [
        {
          id: 10,
          web_name: "Player One",
          news: "An older availability update.",
          news_added: "2026-10-20T12:00:00Z",
        },
        {
          id: 20,
          web_name: "Player Two",
          news: "A newer availability update.",
          news_added: "2026-10-22T12:00:00Z",
        },
        { id: 30, web_name: "Player Three", news: "   " },
        { id: 40, web_name: "", news: "Missing player name." },
      ],
    }),
    [
      {
        title: "Player Two: A newer availability update.",
        url: "https://fantasy.premierleague.com/players/20",
        source: "Fantasy Premier League",
        publishedAt: "2026-10-22T12:00:00.000Z",
      },
      {
        title: "Player One: An older availability update.",
        url: "https://fantasy.premierleague.com/players/10",
        source: "Fantasy Premier League",
        publishedAt: "2026-10-20T12:00:00.000Z",
      },
    ],
  );
});

test("rejects player-news payloads without a player registry", () => {
  assert.throws(() => parseFantasyPlayerNews({}), /missing its player registry/);
});
