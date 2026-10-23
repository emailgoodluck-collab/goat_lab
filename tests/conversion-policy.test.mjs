import assert from "node:assert/strict";
import test from "node:test";
import {
  assertDailyOutflowWithinPolicy,
  calculateAuthoritativeSettlement,
  convertGameCreditsToUsdMinor,
  previewGameCreditConversion,
} from "../dist/conversion-policy.js";

test("converts whole game credits to exact USDT base units without floating-point math", () => {
  assert.deepEqual(previewGameCreditConversion(100), {
    available: true,
    gameCredits: 100,
    usdtAmount: "1.00",
    usdtBaseUnits: "1000000000000000000",
    minimumWithdrawalCredits: 1000,
    minimumWithdrawalUsdt: "10.00",
    eligibleForWithdrawal: false,
    withdrawalsEnabled: false,
  });
});

test("applies the configured 1,000-credit minimum and keeps payouts disabled", () => {
  const preview = previewGameCreditConversion(1_000);

  assert.equal(preview.usdtAmount, "10.00");
  assert.equal(preview.eligibleForWithdrawal, true);
  assert.equal(preview.withdrawalsEnabled, false);
  assert.deepEqual(calculateAuthoritativeSettlement(1_000), {
    gameCredits: 1_000,
    usdtPayableBaseUnits: 10n * 10n ** 18n,
  });
  assert.throws(() => calculateAuthoritativeSettlement(999), /below_minimum_or_invalid_game_credits/);
});

test("maps credits to exact USD minor units using the configured rate", () => {
  assert.equal(convertGameCreditsToUsdMinor(100), 100);
  assert.equal(convertGameCreditsToUsdMinor(1000), 1000);
  assert.throws(() => convertGameCreditsToUsdMinor(0), /invalid_game_credits/);
  assert.throws(() => convertGameCreditsToUsdMinor(1.5), /invalid_game_credits/);
});

test("rejects non-integer, negative, and unsafe game-credit balances", () => {
  for (const value of [null, "100", -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(previewGameCreditConversion(value).available, false);
    assert.equal(previewGameCreditConversion(value).errorCode, "invalid_game_credits");
  }
});

test("daily outflow policy rejects amounts above its exact base-unit limit", () => {
  assert.doesNotThrow(() =>
    assertDailyOutflowWithinPolicy(499_999n * 10n ** 18n, 10n ** 18n),
  );
  assert.throws(
    () => assertDailyOutflowWithinPolicy(500_000n * 10n ** 18n, 1n),
    /daily_outflow_limit_exceeded/,
  );
});
