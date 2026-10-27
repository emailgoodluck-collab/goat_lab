import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import app from "../dist/server.js";

test("financial status remains protected and withdrawal routes require authentication", async () => {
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
    const competitionStandingsResponse = await fetch(`${baseUrl}/api/fantasy/competitions/standings`);
    assert.equal(competitionStandingsResponse.status, 401, "competition standings must require an authenticated user");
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
    const progressionResponse = await fetch(`${baseUrl}/api/fantasy/me/progression`);
    assert.equal(progressionResponse.status, 401, "account progression must require an authenticated user");
    const progressionSaveResponse = await fetch(`${baseUrl}/api/fantasy/me/progression`, { method: "PUT" });
    assert.equal(progressionSaveResponse.status, 401, "progression updates must require an authenticated user");
    const progressionImportResponse = await fetch(`${baseUrl}/api/fantasy/me/progression/import`, { method: "POST" });
    assert.equal(progressionImportResponse.status, 401, "guest progression import must require an authenticated user");
    const coinConversionResponse = await fetch(`${baseUrl}/api/fantasy/me/convert-coins`, { method: "POST" });
    assert.equal(coinConversionResponse.status, 401, "coin conversion must require an authenticated user");
    const rewardFundingResponse = await fetch(`${baseUrl}/api/rewards/fund`, { method: "POST" });
    assert.equal(rewardFundingResponse.status, 404, "reward funding must require operator reconciliation access");
    const rewardAllocationResponse = await fetch(`${baseUrl}/api/rewards/allocate`, { method: "POST" });
    assert.equal(rewardAllocationResponse.status, 404, "reward allocation must require operator reconciliation access");
    const managersResponse = await fetch(`${baseUrl}/api/fantasy/managers`);
    assert.equal(managersResponse.status, 401, "the manager directory must require an authenticated user");
    const withdrawalRequestResponse = await fetch(`${baseUrl}/api/withdrawals/request`, { method: "POST" });
    assert.equal(withdrawalRequestResponse.status, 401, "withdrawal requests must require an authenticated user");
    const withdrawalReviewResponse = await fetch(`${baseUrl}/api/withdrawals/review`, { method: "POST" });
    assert.equal(withdrawalReviewResponse.status, 401, "withdrawal review must require an authenticated user");
    const withdrawalStatusResponse = await fetch(`${baseUrl}/api/withdrawals/me`);
    assert.equal(withdrawalStatusResponse.status, 401, "withdrawal history must require an authenticated user");

    for (const route of [
      "/api/fantasy/yield/status",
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
