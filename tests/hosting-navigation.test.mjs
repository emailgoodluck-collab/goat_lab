import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const root = new URL("../", import.meta.url);
const firebaseConfig = JSON.parse(readFileSync(new URL("firebase.json", root), "utf8"));
const appSource = readFileSync(new URL("public/firestorm/app.js", root), "utf8");
const apiConfig = readFileSync(new URL("public/api-config.js", root), "utf8");

test("Firebase Hosting does not route API requests to an undeployed Function", () => {
  const rewrites = firebaseConfig.hosting.rewrites;

  assert.ok(rewrites.some((rewrite) => rewrite.source === "**" && rewrite.destination === "/index.html"));
  assert.ok(rewrites.every((rewrite) => !rewrite.function));
  assert.match(apiConfig, /https:\/\/fantasy-api-r6nr\.onrender\.com\/api/);
});

test("fantasy brand link returns to the public Goal Diggers landing page", () => {
  assert.match(appSource, /<a class="brand" href="\/" aria-label="Back to the Goal Diggers main page">/);
  assert.doesNotMatch(appSource, /<a class="brand" href="#fantasy"/);
  assert.match(appSource, /<a class="app-primary-nav__link" href="\/" aria-label="Back to the Goal Diggers main page" title="Main site">/);
  assert.match(appSource, /\['fantasy', 'Game home'/);
});
