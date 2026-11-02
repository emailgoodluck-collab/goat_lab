import assert from "node:assert/strict";
import test from "node:test";
import {
  allocateContestGrossPool,
  completeWithdrawal,
  convertFundedCoins,
  creditFundedCoins,
  creditNativeActivityCoin,
  parseEarningsLedger,
  releaseWithdrawal,
  refundWagerStake,
  reserveWagerStake,
  settleContestWagerPool,
  reserveWithdrawal,
  settleWagerStake,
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

test("native app activity credits one coin and rejects invalid wallet balances", () => {
  const credited = creditNativeActivityCoin({ coins: 120, fundedCoins: 80 });
  assert.equal(credited.coins, 121);
  assert.equal(credited.fundedCoins, 81);
  assert.equal(credited.availableEarningsMinor, 0);
  assert.equal(credited.escrowedWagersMinor, 0);
  assert.throws(() => creditNativeActivityCoin({ coins: Number.MAX_SAFE_INTEGER }), /ledger_amount_overflow/);
  assert.throws(() => creditNativeActivityCoin({ coins: 0, fundedCoins: -1 }), /invalid_funded_coin_balance/);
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

test("reserves funded coins first and converted earnings for the remaining wager value", () => {
  const result = reserveWagerStake({
    coins: 80,
    fundedCoins: 60,
    availableEarningsMinor: 50,
    escrowedWagersMinor: 10,
  }, 100);

  assert.deepEqual(result.stake, {
    amountMinor: 100,
    coinStake: 60,
    earningsStakeMinor: 40,
  });
  assert.equal(result.wallet.coins, 20);
  assert.equal(result.wallet.fundedCoins, 0);
  assert.equal(result.wallet.availableEarningsMinor, 10);
  assert.equal(result.wallet.escrowedWagersMinor, 110);
});

test("wager refunds restore the original wallet sources and release escrow", () => {
  const initialWallet = {
    coins: 80,
    fundedCoins: 60,
    availableEarningsMinor: 50,
    escrowedWagersMinor: 10,
  };
  const reserved = reserveWagerStake(initialWallet, 100);
  const refunded = refundWagerStake(reserved.wallet, reserved.stake);

  assert.equal(refunded.coins, initialWallet.coins);
  assert.equal(refunded.fundedCoins, initialWallet.fundedCoins);
  assert.equal(refunded.availableEarningsMinor, initialWallet.availableEarningsMinor);
  assert.equal(refunded.escrowedWagersMinor, initialWallet.escrowedWagersMinor);
});

test("wager settlement removes each stake from escrow and credits only the verified payout", () => {
  const reserved = reserveWagerStake({
    coins: 100,
    fundedCoins: 100,
    availableEarningsMinor: 0,
    escrowedWagersMinor: 0,
  }, 100);
  const settled = settleWagerStake(reserved.wallet, reserved.stake, 250);

  assert.equal(settled.coins, 0);
  assert.equal(settled.fundedCoins, 0);
  assert.equal(settled.availableEarningsMinor, 250);
  assert.equal(settled.escrowedWagersMinor, 0);
});

test("wager stakes reject unbacked funds, invalid payouts, and escrow underflow", () => {
  assert.throws(
    () => reserveWagerStake({ coins: 50, fundedCoins: 50, availableEarningsMinor: 10 }, 61),
    /insufficient_available_earnings/,
  );
  assert.throws(
    () => reserveWagerStake({ coins: 50, fundedCoins: 50, availableEarningsMinor: 0 }, 51),
    /insufficient_available_earnings/,
  );
  assert.throws(
    () => settleWagerStake({ escrowedWagersMinor: 0 }, { amountMinor: 10, coinStake: 10, earningsStakeMinor: 0 }, 0),
    /insufficient_wager_escrow/,
  );
  assert.throws(
    () => settleWagerStake({ escrowedWagersMinor: 10 }, { amountMinor: 10, coinStake: 10, earningsStakeMinor: 0 }, -1),
    /invalid_wager_payout/,
  );
});

test("settles an official weekly or monthly pool using the configured shares", () => {
  const outcome = settleContestWagerPool([
    { uid: "manager-a", score: 100, stakeMinor: 100 },
    { uid: "manager-b", score: 90, stakeMinor: 100 },
    { uid: "manager-c", score: 80, stakeMinor: 100 },
    { uid: "manager-d", score: 70, stakeMinor: 100 },
  ]);

  assert.equal(outcome.refund, false);
  assert.equal(outcome.payouts.get("manager-a"), 200);
  assert.equal(outcome.payouts.get("manager-b"), 120);
  assert.equal(outcome.payouts.get("manager-c"), 60);
  assert.equal(outcome.enterpriseShareMinor, 20);
  assert.equal(
    [...outcome.payouts.values()].reduce((sum, amount) => sum + amount, 0)
      + outcome.enterpriseShareMinor,
    400,
  );
});

test("refunds all pool stakes when fewer than three managers enter or a paid place ties", () => {
  const twoEntries = settleContestWagerPool([
    { uid: "manager-a", score: 100, stakeMinor: 100 },
    { uid: "manager-b", score: 90, stakeMinor: 100 },
  ]);
  assert.equal(twoEntries.refund, true);
  assert.equal(twoEntries.result, "refunded_insufficient_entries");

  const tiedSecond = settleContestWagerPool([
    { uid: "manager-a", score: 100, stakeMinor: 100 },
    { uid: "manager-b", score: 90, stakeMinor: 100 },
    { uid: "manager-c", score: 90, stakeMinor: 100 },
  ]);
  assert.equal(tiedSecond.refund, true);
  assert.equal(tiedSecond.result, "refunded_tied_standings");
  assert.equal(tiedSecond.enterpriseShareMinor, 0);
});
