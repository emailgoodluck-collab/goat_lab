import assert from "node:assert/strict";
import test from "node:test";
import {
  allocateContestGrossPool,
  completeWithdrawal,
  convertFundedCoins,
  creditFundedCoins,
  parseEarningsLedger,
  releaseWithdrawal,
  reserveWithdrawal,
} from "../dist/financial-ledger.js";

const ledger = {
  availableEarningsMinor: 1250,
  lockedEarningsMinor: 100,
  escrowedWagersMinor: 75,
  pendingWithdrawalMinor: 50,
  paidOutMinor: 300,
  currency: "USD",
  currencyExponent: 2,
};

test("withdrawal reservation moves existing available funds into pending", () => {
  assert.deepEqual(reserveWithdrawal(ledger, 500), {
    ...ledger,
    availableEarningsMinor: 750,
    pendingWithdrawalMinor: 550,
  });
  assert.equal(ledger.availableEarningsMinor, 1250);
});

test("released withdrawals return to available without changing other ledger buckets", () => {
  assert.deepEqual(releaseWithdrawal(ledger, 50), {
    ...ledger,
    availableEarningsMinor: 1300,
    pendingWithdrawalMinor: 0,
  });
});

test("completed withdrawals move pending funds into paid-out totals", () => {
  assert.deepEqual(completeWithdrawal(ledger, 50), {
    ...ledger,
    pendingWithdrawalMinor: 0,
    paidOutMinor: 350,
  });
});

test("parses persisted wallet data and rejects malformed ledger fields", () => {
  assert.deepEqual(parseEarningsLedger(ledger), ledger);
  assert.throws(() => parseEarningsLedger({}), /invalid_currency/);
  assert.throws(
    () => parseEarningsLedger({ ...ledger, availableEarningsMinor: "1250" }),
    /invalid_availableEarningsMinor/,
  );
  assert.throws(
    () => parseEarningsLedger({ ...ledger, pendingWithdrawalMinor: -1 }),
    /invalid_pendingWithdrawalMinor/,
  );
});

test("withdrawals reject invalid, below-minimum, and unfunded amounts", () => {
  assert.throws(() => reserveWithdrawal(ledger, 0), /invalid_amount/);
  assert.throws(() => reserveWithdrawal(ledger, 299), /below_minimum_withdrawal/);
  assert.equal(reserveWithdrawal(ledger, 300).availableEarningsMinor, 950);
  assert.throws(() => reserveWithdrawal(ledger, 1300), /insufficient_available_earnings/);
});

test("funded reward credits increase coin and backed balances together", () => {
  assert.deepEqual(creditFundedCoins({ coins: 120, fundedCoins: 80 }, 250), {
    coins: 370,
    fundedCoins: 330,
    availableEarningsMinor: 0,
    lockedEarningsMinor: 0,
    escrowedWagersMinor: 0,
    pendingWithdrawalMinor: 0,
    paidOutMinor: 0,
    currency: "USD",
    currencyExponent: 2,
  });
  assert.throws(() => creditFundedCoins({ coins: -1, fundedCoins: 0 }, 100), /invalid_coin_balance/);
});

test("coin conversion moves only funded credits into available earnings minor units", () => {
  const result = convertFundedCoins({
    coins: 1250,
    fundedCoins: 1000,
    availableEarningsMinor: 500,
    lockedEarningsMinor: 0,
    escrowedWagersMinor: 0,
    pendingWithdrawalMinor: 0,
    paidOutMinor: 0,
    currency: "USD",
    currencyExponent: 2,
  }, 1000);
  assert.deepEqual(result, {
    wallet: {
      coins: 250,
      fundedCoins: 0,
      availableEarningsMinor: 500,
      lockedEarningsMinor: 0,
      escrowedWagersMinor: 0,
      pendingWithdrawalMinor: 0,
      paidOutMinor: 0,
      currency: "USD",
      currencyExponent: 2,
    },
    ledger: {
      availableEarningsMinor: 1500,
      lockedEarningsMinor: 0,
      escrowedWagersMinor: 0,
      pendingWithdrawalMinor: 0,
      paidOutMinor: 0,
      currency: "USD",
      currencyExponent: 2,
    },
    amountMinor: 1000,
  });
  assert.throws(() => convertFundedCoins({ coins: 5000, fundedCoins: 0 }, 1000), /insufficient_funded_coins/);
  assert.throws(() => convertFundedCoins({ coins: 500, fundedCoins: 500 }, 1000), /insufficient_funded_coins/);
  const oneDollar = convertFundedCoins({ coins: 100, fundedCoins: 100 }, 100);
  assert.equal(oneDollar.amountMinor, 100);
  assert.equal(oneDollar.ledger.availableEarningsMinor, 100);
});

test("currency metadata is required and minor units are never formatted as a guessed currency", () => {
  assert.throws(
    () => reserveWithdrawal({ ...ledger, currency: "" }, 500),
    /invalid_currency/,
  );
  assert.throws(
    () => reserveWithdrawal({ ...ledger, currencyExponent: 8 }, 500),
    /invalid_currency_exponent/,
  );
});

test("allocates the full gross contest pool as 50/30/15/5 including the enterprise share", () => {
  assert.deepEqual(allocateContestGrossPool(100_000), {
    grossPoolMinor: 100_000,
    firstPlaceMinor: 50_000,
    secondPlaceMinor: 30_000,
    thirdPlaceMinor: 15_000,
    enterpriseShareMinor: 5_000,
  });
});

test("assigns fractional minor units by largest remainder and never loses pool value", () => {
  const allocation = allocateContestGrossPool(10_001);
  const { grossPoolMinor, ...shares } = allocation;

  assert.deepEqual(shares, {
    firstPlaceMinor: 5_001,
    secondPlaceMinor: 3_000,
    thirdPlaceMinor: 1_500,
    enterpriseShareMinor: 500,
  });
  assert.equal(Object.values(shares).reduce((sum, amount) => sum + amount, 0), grossPoolMinor);
  assert.deepEqual(allocateContestGrossPool(1), {
    grossPoolMinor: 1,
    firstPlaceMinor: 1,
    secondPlaceMinor: 0,
    thirdPlaceMinor: 0,
    enterpriseShareMinor: 0,
  });
});

test("rejects invalid contest pool amounts", () => {
  for (const amount of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => allocateContestGrossPool(amount), /invalid_contest_pool/);
  }
});
