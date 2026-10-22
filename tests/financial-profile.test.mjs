import assert from "node:assert/strict";
import test from "node:test";
import { renderProfileRoute } from "../public/firestorm/views/profile.js";

test("shows wallet rules honestly and lets managers save profile and payout details", () => {
  const html = renderProfileRoute({
    state: {
      wallet: {
        coins: 1250,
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

  assert.match(html, /12\.50 USDT estimated at the server-set rate/);
  assert.match(html, /game credits are not a USDT balance/);
  assert.match(html, /1,000 credits \(10\.00 USDT\)/);
  assert.match(html, /Requests cannot currently be submitted/);
  assert.match(html, /<button type="button" class="action-btn" disabled/);
  assert.match(html, /data-action="profile-save"/);
  assert.match(html, /name="displayName"/);
  assert.match(html, /name="payoutAddress"/);
  assert.match(html, /BNB Smart Chain · BEP-20 USDT/);
  assert.match(html, /data-action="reveal-wallet-balance"/);
  assert.doesNotMatch(html, /read-only legacy wallet record|not a payout promise/);
  assert.match(html, /data-value="1,250"/);
});
