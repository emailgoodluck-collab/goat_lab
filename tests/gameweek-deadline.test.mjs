import assert from "node:assert/strict";
import test from "node:test";
import { parseNextGameweekDeadline } from "../dist/fpl-sync.js";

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
