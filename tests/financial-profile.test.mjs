import assert from "node:assert/strict";
import test from "node:test";
import { renderProfileRoute } from "../public/firestorm/views/profile.js";

test("shows a concise coin estimate and lets managers save payout details", () => {
  const html = renderProfileRoute({
    state: {
      wallet: {
        coins: 1250,
        fundedCoins: 1250,
        availableEarningsMinor: 300,
        escrowedWagersMinor: 125,
        withdrawalCapacityMinor: 1550,
        conversionPreview: {
          available: true,
          usdtAmount: "12.50",
          minimumWithdrawalCredits: 300,
          minimumWithdrawalUsdt: "3.00",
          eligibleForWithdrawal: true,
          withdrawalsEnabled: false,
        },
      },
      walletLedgerEntries: [{
        type: "NATIVE_ACTIVITY_CREDIT",
        amountMinor: 1,
        coinsCredited: 1,
        currency: "USD",
        createdAt: "2026-11-01T12:00:00.000Z",
      }, {
        type: "WAGER_STAKE_DEBIT",
        amountMinor: 100,
        coinStake: 50,
        earningsStakeMinor: 50,
        currency: "USD",
        createdAt: "2026-11-01T12:05:00.000Z",
      }],
      walletExists: true,
      walletError: "",
      profileError: "",
      profileSaved: false,
      profileSaving: false,
      authenticated: true,
      currentUserId: "manager-01",
      account: {
        displayName: "Manager",
        bio: "",
        payoutAddress: "",
        payoutNetwork: "",
        accountLock: "active",
      },
      guestId: "manager-01",
    },
    getProgressionLabel: () => "Novice",
    getProgressionPercent: () => 0,
  });

  assert.match(html, /Conversion balance: 1,250 credits · 12\.50 USDT available for conversion/);
  assert.match(html, /Available earnings: \$3\.00 USD/);
  assert.match(html, /Reserved for wagers: \$1\.25 USD equivalent/);
  assert.match(html, /max="15\.50"/);
  assert.match(html, /then the coin balance at the current conversion rate/);
  assert.match(html, /data-action="convert-funded-coins"/);
  assert.doesNotMatch(html, /atomic reservation|authoritative ledger|withdrawals remain disabled|Claim earnings/);
  assert.match(html, /data-action="profile-save"/);
  assert.match(html, /data-action="withdrawal-request"/);
  assert.match(html, /Withdrawal history/);
  assert.match(html, /name="displayName"/);
  assert.match(html, /name="payoutAddress"/);
  assert.match(html, /BNB Smart Chain · BEP-20 USDT/);
  assert.match(html, /data-action="reveal-wallet-balance"/);
  assert.doesNotMatch(html, /Requests cannot currently be submitted|estimate does not enable a payout/);
  assert.match(html, /data-value="1,250"/);
  assert.match(html, /\+1 coin from app activity/);
  assert.match(html, /Wager stake reserved · 50 coins \+ \$0\.50 earnings/);
  assert.match(html, /Squad, lineup, and transfer operations do not earn coins/);
});

test("does not display default zeroes as a saved wallet when the UID has no wallet record", () => {
  const html = renderProfileRoute({
    state: {
      wallet: {
        coins: 0,
        fundedCoins: 0,
        availableEarningsMinor: 0,
      },
      walletExists: false,
      walletError: "",
      profileError: "",
      profileSaved: false,
      profileSaving: false,
      authenticated: true,
      currentUserId: "manager-02",
      accountIdentity: {
        accountId: "manager-02",
        email: "manager@example.com",
        emailVerified: true,
        projectId: "fantasy-edge-2hlqj",
        signInProvider: "password",
      },
      account: {
        displayName: "Manager",
        bio: "",
        payoutAddress: "",
        payoutNetwork: "",
        accountLock: "active",
      },
      guestId: "guest-02",
    },
    getProgressionLabel: () => "Novice",
    getProgressionPercent: () => 0,
  });

  assert.match(html, /Account ID · manager-02/);
  assert.match(html, /Sign-in email · manager@example\.com · verified/);
  assert.match(html, /Firebase project · fantasy-edge-2hlqj/);
  assert.match(html, /No wallet record is linked to this Firebase sign-in/);
  assert.match(html, /data-value="—"/);
  assert.match(html, /Available earnings: — USD/);
  assert.doesNotMatch(html, /Available earnings: \$0\.00 USD/);
});
