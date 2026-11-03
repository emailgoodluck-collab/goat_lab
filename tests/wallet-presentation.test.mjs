import assert from "node:assert/strict";
import test from "node:test";
import { getUtcWeek, roundCoinActivitySummary } from "../dist/coin-analytics.js";
import { createWalletPresentation, projectWalletLedgerEntry } from "../dist/wallet-presentation.js";

test("rounds weekly activity totals down into 100-coin bands", () => {
  assert.equal(roundCoinActivitySummary(0), 0);
  assert.equal(roundCoinActivitySummary(99), 0);
  assert.equal(roundCoinActivitySummary(100), 100);
  assert.equal(roundCoinActivitySummary(199), 100);
  assert.equal(roundCoinActivitySummary(200), 200);
  assert.throws(() => roundCoinActivitySummary(-1), /invalid_activity_count/);
  assert.throws(() => roundCoinActivitySummary(1.5), /invalid_activity_count/);
});

test("uses Monday-to-Monday UTC analytics weeks", () => {
  assert.deepEqual(getUtcWeek(new Date("2026-11-05T12:00:00.000Z")), {
    start: "2026-11-02T00:00:00.000Z",
    end: "2026-11-09T00:00:00.000Z",
  });
  assert.deepEqual(getUtcWeek(new Date("2026-11-01T23:59:59.000Z")), {
    start: "2026-10-26T00:00:00.000Z",
    end: "2026-11-02T00:00:00.000Z",
  });
});

test("projects exact wallet balances into a sanitized client summary", () => {
  const result = createWalletPresentation({
    coins: 1250,
    fundedCoins: 1200,
    availableEarningsMinor: 300,
    escrowedWagersMinor: 125,
    pendingWithdrawalMinor: 0,
    currency: "USD",
    currencyExponent: 2,
  }, 137, {
    start: "2026-11-02T00:00:00.000Z",
    end: "2026-11-09T00:00:00.000Z",
  });

  assert.deepEqual(result, {
    wallet: {
      availableEarningsMinor: 300,
      escrowedWagersMinor: 125,
      pendingWithdrawalMinor: 0,
      currency: "USD",
      currencyExponent: 2,
      conversionPreview: {
        eligibleForConversion: true,
        minimumWithdrawalCredits: 300,
      },
      withdrawalEligible: true,
    },
    analyticsSummary: {
      weeklyCoinTotal: 100,
      weekStart: "2026-11-02T00:00:00.000Z",
      weekEnd: "2026-11-09T00:00:00.000Z",
    },
  });
});

test("coin holdings alone do not enable a USD withdrawal", () => {
  const result = createWalletPresentation({
    coins: 500,
    fundedCoins: 500,
    availableEarningsMinor: 0,
  }, 100, {
    start: "2026-11-02T00:00:00.000Z",
    end: "2026-11-09T00:00:00.000Z",
  });

  assert.equal(result.wallet.withdrawalEligible, false);
  assert.equal(result.wallet.conversionPreview.eligibleForConversion, true);
});

test("hides per-activity coin ledger entries and coin amounts from conversion history", () => {
  assert.equal(projectWalletLedgerEntry("activity-1", {
    type: "NATIVE_ACTIVITY_CREDIT",
    amountMinor: 1,
    coinsCredited: 1,
  }), null);

  const conversion = projectWalletLedgerEntry("conversion-1", {
    type: "COIN_CONVERSION_CREDIT",
    amountMinor: 300,
    coinsConverted: 300,
    currency: "USD",
  });
  assert.equal(conversion.amountMinor, 300);
  assert.equal("coinsConverted" in conversion, false);
});
