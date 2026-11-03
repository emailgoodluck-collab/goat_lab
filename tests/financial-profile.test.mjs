import assert from "node:assert/strict";
import test from "node:test";
import { renderProfileRoute } from "../public/firestorm/views/profile.js";

test("shows only a rounded weekly coin summary and keeps conversion available", () => {
  const html = renderProfileRoute({
    state: {
      wallet: {
        coins: 1250,
        fundedCoins: 1250,
        availableEarningsMinor: 300,
        escrowedWagersMinor: 125,
        withdrawalCapacityMinor: 1550,
        conversionPreview: {
          eligibleForConversion: true,
          minimumWithdrawalCredits: 300,
        },
        withdrawalEligible: true,
        analyticsSummary: {
          weeklyCoinTotal: 100,
          weekStart: "2026-11-02T00:00:00.000Z",
          weekEnd: "2026-11-09T00:00:00.000Z",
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

  assert.match(html, /100\+ coins<\/strong> this UTC week/);
  assert.match(html, /analytics are shown in 100-coin bands/i);
  assert.match(html, /Available earnings: \$3\.00 USD/);
  assert.match(html, /Reserved for wagers: \$1\.25 USD equivalent/);
  assert.doesNotMatch(html, /max="15\.50"/);
  assert.match(html, /available USD earnings only; convert coins first/);
  assert.match(html, /data-action="coin-conversion"/);
  assert.doesNotMatch(html, /atomic reservation|authoritative ledger|withdrawals remain disabled|Claim earnings/);
  assert.match(html, /data-action="profile-save"/);
  assert.match(html, /data-action="withdrawal-request"/);
  assert.match(html, /Withdrawal history/);
  assert.match(html, /name="displayName"/);
  assert.match(html, /name="payoutAddress"/);
  assert.match(html, /BNB Smart Chain · BEP-20 USDT/);
  assert.doesNotMatch(html, /data-action="reveal-wallet-balance"|data-coin-balance|data-value="1,250"/);
  assert.doesNotMatch(html, /Requests cannot currently be submitted|estimate does not enable a payout/);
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
  assert.doesNotMatch(html, /data-value=|data-coin-balance|Coin balance/);
  assert.match(html, /Available earnings: — USD/);
  assert.doesNotMatch(html, /Available earnings: \$0\.00 USD/);
});
