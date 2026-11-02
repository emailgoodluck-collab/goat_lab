import assert from "node:assert/strict";
import test from "node:test";
import {
  NATIVE_ACTIVITY_COINS_PER_EVENT,
  creditNativeActivityCoin,
} from "../dist/financial-ledger.js";

test("native app activity increments coin and funded balances once", () => {
  assert.equal(NATIVE_ACTIVITY_COINS_PER_EVENT, 1);
  assert.deepEqual(creditNativeActivityCoin({ coins: 120, fundedCoins: 80 }), {
    coins: 121,
    fundedCoins: 81,
  });
});

test("native app activity rejects malformed or overflowing balances", () => {
  assert.throws(() => creditNativeActivityCoin({ coins: -1, fundedCoins: 0 }), /invalid_coin_balance/);
  assert.throws(
    () => creditNativeActivityCoin({ coins: Number.MAX_SAFE_INTEGER, fundedCoins: 0 }),
    /ledger_amount_overflow/,
  );
});
