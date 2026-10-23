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
        conversionPreview: {
          available: true,
          usdtAmount: "12.50",
          minimumWithdrawalCredits: 1000,
          minimumWithdrawalUsdt: "10.00",
          eligibleForWithdrawal: true,
          withdrawalsEnabled: false,
        },
      },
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

  assert.match(html, /Funded balance: 1,250 credits · 12\.50 USDT available for conversion/);
  assert.match(html, /Available earnings: \$3\.00 USD/);
  assert.match(html, /data-action="convert-funded-coins"/);
  assert.doesNotMatch(html, /atomic reservation|authoritative ledger|withdrawals remain disabled|Claim earnings/);
  assert.match(html, /data-action="profile-save"/);
  assert.match(html, /name="displayName"/);
  assert.match(html, /name="payoutAddress"/);
  assert.match(html, /BNB Smart Chain · BEP-20 USDT/);
  assert.match(html, /data-action="reveal-wallet-balance"/);
  assert.doesNotMatch(html, /Requests cannot currently be submitted|estimate does not enable a payout/);
  assert.match(html, /data-value="1,250"/);
});
