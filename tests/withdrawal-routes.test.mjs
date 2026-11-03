import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import express from "express";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  adminRoleDocumentPath,
  createWithdrawalRoutes,
  toUsdtBaseUnits,
} from "../dist/withdrawal-routes.js";
import { getWithdrawalSqlPool } from "../dist/fantasy-sql.js";

const projectDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("administrator role documents use the explicit member registry path", () => {
  assert.equal(adminRoleDocumentPath("firebase-uid"), "admins/roles/members/firebase-uid");
  const rules = readFileSync(path.join(projectDirectory, "firestore.rules"), "utf8");
  assert.match(rules, /admins\/roles\/members\/\$\(request\.auth\.uid\)/);
  assert.match(rules, /get\([^;]+\.data\.role == 'admin'/s);
});

test("withdrawal USD minor units convert exactly to BSC USDT base units", () => {
  assert.equal(toUsdtBaseUnits(300), "3000000000000000000");
  assert.equal(toUsdtBaseUnits(1250), "12500000000000000000");
  assert.throws(() => toUsdtBaseUnits(0), /invalid_withdrawal_amount/);
  assert.throws(() => toUsdtBaseUnits(1.5), /invalid_withdrawal_amount/);
});

test("withdrawal and review routes require Firebase authentication", async () => {
  const app = express();
  app.use(express.json());
  app.use("/api/withdrawals", createWithdrawalRoutes());
  const server = app.listen(0);

  try {
    await new Promise((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address === "object");
    const baseUrl = `http://127.0.0.1:${address.port}/api/withdrawals`;
    const requestResponse = await fetch(`${baseUrl}/request`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amountMinor: 300, idempotencyKey: "test-key-00000001" }),
    });
    assert.equal(requestResponse.status, 401);
    assert.deepEqual(await requestResponse.json(), { success: false, error: "auth_required" });

    const reviewResponse = await fetch(`${baseUrl}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId: "request-1", decision: "APPROVED" }),
    });
    assert.equal(reviewResponse.status, 401);
    assert.deepEqual(await reviewResponse.json(), { success: false, error: "auth_required" });

    const queueResponse = await fetch(`${baseUrl}/admin/queue`);
    assert.equal(queueResponse.status, 401);
    assert.deepEqual(await queueResponse.json(), { success: false, error: "auth_required" });
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
});

test("withdrawal queue fails closed without its dedicated database URL", () => {
  const previous = process.env.WITHDRAWAL_DATABASE_URL;
  delete process.env.WITHDRAWAL_DATABASE_URL;
  try {
    assert.throws(getWithdrawalSqlPool, /WITHDRAWAL_DATABASE_URL is required/);
  } finally {
    if (previous === undefined) delete process.env.WITHDRAWAL_DATABASE_URL;
    else process.env.WITHDRAWAL_DATABASE_URL = previous;
  }
});

test("CashCore SQL grants cannot change withdrawal approval provenance", () => {
  const grants = readFileSync(path.join(projectDirectory, "database", "cashcore-withdrawal-role-grants.sql"), "utf8");
  const workerUpdate = grants.match(
    /GRANT UPDATE\s*\(([^)]*)\)\s*ON TABLE withdrawal_requests TO gdf_cashcore_worker;/i,
  );

  assert.ok(workerUpdate, "CashCore must have an explicit column-level UPDATE grant");
  assert.doesNotMatch(grants, /GRANT SELECT,\s*UPDATE ON TABLE withdrawal_requests TO gdf_cashcore_worker/i);
  assert.doesNotMatch(workerUpdate[1], /\bapproved_by\b|\bapproved_at\b/i);
  assert.match(workerUpdate[1], /\bstatus\b/i);
  assert.match(workerUpdate[1], /\braw_signed_tx\b/i);
});

test("production startup rejects reuse of the migration database login", () => {
  const environment = { ...process.env };
  environment.DATABASE_URL = "postgres://same-user:password@localhost:5432/fantasy";
  environment.DATABASE_MIGRATION_URL = "postgres://same-user:password@localhost:5432/fantasy";
  const result = spawnSync(
    process.execPath,
    [path.join(projectDirectory, "scripts", "start-server.mjs")],
    { cwd: projectDirectory, env: environment, encoding: "utf8" },
  );

  assert.equal(result.status, 1);
  assert.match(result.stderr, /different restricted login/);
});

test("production startup rejects reuse of the Fantasy API login for the withdrawal queue", () => {
  const environment = { ...process.env };
  environment.DATABASE_URL = "postgres://fantasy_api:secret@localhost:5432/fantasy";
  environment.DATABASE_MIGRATION_URL = "postgres://migrator:secret@localhost:5432/fantasy";
  environment.WITHDRAWAL_DATABASE_URL = "postgres://fantasy_api:other@localhost:5432/fantasy";
  const result = spawnSync(
    process.execPath,
    [path.join(projectDirectory, "scripts", "start-server.mjs")],
    { cwd: projectDirectory, env: environment, encoding: "utf8" },
  );

  assert.equal(result.status, 1);
  assert.match(result.stderr, /WITHDRAWAL_DATABASE_URL must use a dedicated login/);
});

test("production startup rejects reuse of the migration login for the withdrawal queue", () => {
  const environment = { ...process.env };
  environment.DATABASE_URL = "postgres://fantasy_api:secret@localhost:5432/fantasy";
  environment.DATABASE_MIGRATION_URL = "postgres://migrator:secret@localhost:5432/fantasy";
  environment.WITHDRAWAL_DATABASE_URL = "postgres://migrator:other@localhost:5432/fantasy";
  const result = spawnSync(
    process.execPath,
    [path.join(projectDirectory, "scripts", "start-server.mjs")],
    { cwd: projectDirectory, env: environment, encoding: "utf8" },
  );

  assert.equal(result.status, 1);
  assert.match(result.stderr, /WITHDRAWAL_DATABASE_URL must use a dedicated login/);
});
