import assert from "node:assert/strict";
import test from "node:test";
import {
  buildFantasyAccountIdentity,
  registerFantasyAccountIdentity,
} from "../dist/fantasy-account-identity.js";

test("normalizes authenticated identity while preserving its Firebase UID", () => {
  assert.deepEqual(
    buildFantasyAccountIdentity({
      uid: "manager-01",
      email: " Manager@Example.com ",
      email_verified: true,
      aud: "fantasy-edge-2hlqj",
      firebase: { sign_in_provider: "password" },
    }),
    {
      accountId: "manager-01",
      uid: "manager-01",
      email: "manager@example.com",
      emailVerified: true,
      projectId: "fantasy-edge-2hlqj",
      signInProvider: "password",
    },
  );
});

test("rejects identity records without a Firebase UID", () => {
  assert.throws(
    () => buildFantasyAccountIdentity({ email: "manager@example.com" }),
    /invalid_firebase_user_identity/,
  );
});

test("registry writes are keyed by UID and never contain wallet balances", async () => {
  const identity = buildFantasyAccountIdentity({
    uid: "manager-01",
    email: "manager@example.com",
    email_verified: true,
    aud: "fantasy-edge-2hlqj",
    firebase: { sign_in_provider: "password" },
  });
  let registryRecord = null;
  let registryDocumentId = null;
  const writes = [];
  const accountRef = { collection: "fantasy_account_registry" };
  const db = {
    collection(name) {
      assert.equal(name, "fantasy_account_registry");
      return {
        doc(id) {
          registryDocumentId = id;
          return accountRef;
        },
      };
    },
    async runTransaction(callback) {
      return callback({
        async get(ref) {
          assert.equal(ref, accountRef);
          return { data: () => registryRecord };
        },
        set(ref, value, options) {
          assert.equal(ref, accountRef);
          writes.push({ value, options });
          registryRecord = { ...registryRecord, ...value };
        },
      });
    },
  };

  await registerFantasyAccountIdentity(db, identity);
  assert.equal(registryDocumentId, identity.uid);
  assert.equal(registryRecord.accountId, identity.uid);
  assert.equal(registryRecord.emailNormalized, identity.email);
  assert.equal(registryRecord.projectId, identity.projectId);
  assert.equal(registryRecord.lastSignInProvider, identity.signInProvider);
  assert.equal(writes[0].options.merge, true);
  assert.equal("coins" in registryRecord, false);
  assert.equal("availableEarningsMinor" in registryRecord, false);
});
