import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { getCurrentAuthUser } from "../public/firestorm/auth-user.js";

test("uses the Firebase current user when auth is initialized", () => {
  const signedInUser = { uid: "signed-in-manager" };
  const auth = { currentUser: signedInUser };

  assert.equal(getCurrentAuthUser(auth, null), signedInUser);
});

test("does not fall back to stale ready state after sign-out", () => {
  const staleUser = { uid: "previous-manager" };
  const auth = { currentUser: null };

  assert.equal(getCurrentAuthUser(auth, staleUser), null);
});

test("shares one Firebase auth module instance between UI and squad core", async () => {
  const app = await readFile(new URL("../public/firestorm/app.js", import.meta.url), "utf8");
  const core = await readFile(new URL("../public/firestorm/core.js", import.meta.url), "utf8");
  const auth = await readFile(new URL("../public/firestorm/auth.js", import.meta.url), "utf8");
  const authSpecifier = (source) => source.match(/from ['"](\.\/auth\.js\?v=[^'"]+)['"]/);

  assert.ok(authSpecifier(app), "app imports a versioned auth module");
  assert.ok(authSpecifier(core), "core imports a versioned auth module");
  assert.equal(authSpecifier(core)?.[1], authSpecifier(app)?.[1]);
  assert.match(auth, /export function subscribeFantasyAuthState/);
  assert.match(app, /subscribeFantasyAuthState\(\(user\)/);
});
