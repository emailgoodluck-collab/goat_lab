import assert from "node:assert/strict";
import test from "node:test";
import { renderProfileRoute } from "../public/firestorm/views/profile.js";

test("shows wallet rules honestly and lets managers save profile and payout details", () => {
  const html = renderProfileRoute({
    state: {
      wallet: { coins: 1250 },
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

  assert.match(html, /Coins are game credits/);
  assert.match(html, /coin-to-dollar rate has not been configured/);
  assert.match(html, /minimum is \$3 and each manager may request once per week/);
  assert.match(html, /Requests cannot currently be submitted/);
  assert.match(html, /data-action="profile-save"/);
  assert.match(html, /name="displayName"/);
  assert.match(html, /name="payoutAddress"/);
  assert.match(html, /BNB Smart Chain · BEP-20 USDT/);
  assert.match(html, /data-action="reveal-wallet-balance"/);
  assert.doesNotMatch(html, /read-only legacy wallet record|not a payout promise/);
  assert.match(html, /data-value="1,250"/);
});
