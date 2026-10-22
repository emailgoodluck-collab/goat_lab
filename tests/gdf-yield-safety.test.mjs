import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import app from "../dist/server.js";

test("financial status and retired payout routes are not exposed", async () => {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");

  try {
    const address = server.address();
    assert.ok(address && typeof address === "object");
    const baseUrl = `http://127.0.0.1:${address.port}`;
    const walletResponse = await fetch(`${baseUrl}/api/fantasy/me/wallet`);
    assert.equal(walletResponse.status, 401, "wallet data must require an authenticated user");
    const leaderboardResponse = await fetch(`${baseUrl}/api/fantasy/leaderboard`);
    assert.equal(leaderboardResponse.status, 401, "leaderboard must require an authenticated user");
    const historyResponse = await fetch(`${baseUrl}/api/fantasy/history`);
    assert.equal(historyResponse.status, 401, "historical gameweeks must require an authenticated user");
    const historicalScoresResponse = await fetch(`${baseUrl}/api/fantasy/history/5/scores`);
    assert.equal(historicalScoresResponse.status, 401, "historical scores must require an authenticated user");
    const historicalManagersResponse = await fetch(`${baseUrl}/api/fantasy/history/5/managers`);
    assert.equal(historicalManagersResponse.status, 401, "historical manager standings must require an authenticated user");
    const profileResponse = await fetch(`${baseUrl}/api/fantasy/me/profile`);
    assert.equal(profileResponse.status, 401, "profile data must require an authenticated user");
    const profileSaveResponse = await fetch(`${baseUrl}/api/fantasy/me/profile`, { method: "PUT" });
    assert.equal(profileSaveResponse.status, 401, "profile updates must require an authenticated user");
    const managersResponse = await fetch(`${baseUrl}/api/fantasy/managers`);
    assert.equal(managersResponse.status, 401, "the manager directory must require an authenticated user");

    for (const route of [
      "/api/fantasy/yield/status",
      "/api/withdrawals/request",
      "/api/arena/engagement",
      "/api/fantasy/me/wallet",
    ]) {
      const response = await fetch(`${baseUrl}${route}`, { method: "POST" });
      assert.equal(response.status, 404, `${route} should be retired`);
    }
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});
