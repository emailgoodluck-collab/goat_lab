import assert from "node:assert/strict";
import test from "node:test";
import {
  NATIVE_ACTIVITY_COINS_PER_EVENT,
  creditNativeActivityCoin,
} from "../dist/financial-ledger.js";

test("native app activity increments coin and funded balances once", () => {
  assert.equal(NATIVE_ACTIVITY_COINS_PER_EVENT, 1);
  const credited = creditNativeActivityCoin({ coins: 120, fundedCoins: 80 });
  assert.equal(credited.coins, 121);
  assert.equal(credited.fundedCoins, 81);
  assert.equal(credited.availableEarningsMinor, 0);
  assert.equal(credited.escrowedWagersMinor, 0);
});

test("native app activity rejects malformed or overflowing balances", () => {
  assert.throws(() => creditNativeActivityCoin({ coins: -1, fundedCoins: 0 }), /invalid_coin_balance/);
  assert.throws(
    () => creditNativeActivityCoin({ coins: Number.MAX_SAFE_INTEGER, fundedCoins: 0 }),
    /ledger_amount_overflow/,
  );
  assert.throws(
    () => creditNativeActivityCoin({ coins: 0, fundedCoins: 0, availableEarningsMinor: -1 }),
    /invalid_availableEarningsMinor/,
  );
});
