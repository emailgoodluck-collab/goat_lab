import { escapeHtml } from '../ui.js';

export function renderProfileRoute(core) {
    const wallet = core.state.wallet;
    const hasCoins = Object.prototype.hasOwnProperty.call(wallet, 'coins')
        && Number.isFinite(Number(wallet.coins))
        && Number(wallet.coins) >= 0;
    const coins = hasCoins
        ? new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(Number(wallet.coins))
        : '—';
    const fundedCoins = Number.isSafeInteger(Number(wallet.fundedCoins)) && Number(wallet.fundedCoins) >= 0
        ? Number(wallet.fundedCoins)
        : 0;
    const availableEarnings = Number.isSafeInteger(Number(wallet.availableEarningsMinor))
        && Number(wallet.availableEarningsMinor) >= 0
        ? (Number(wallet.availableEarningsMinor) / 100).toFixed(2)
        : '0.00';
    const conversion = wallet.conversionPreview;
    const conversionText = conversion?.available
        ? `Funded balance: ${fundedCoins.toLocaleString()} credits · ${conversion.usdtAmount} USDT available for conversion.`
        : 'Funded balance is unavailable for conversion.';
    const canConvert = core.state.authenticated
        && fundedCoins >= Number(conversion?.minimumWithdrawalCredits || 1000)
        && !core.state.walletConverting;
    const accountId = core.state.currentUserId || core.state.guestId;

    return `
        <section class="route-grid route-grid--profile">
            <article class="route-panel route-panel--wide">
                <div class="route-panel__head">
                    <div>
                        <p class="eyebrow">Manager profile</p>
                        <h2>Identity & account</h2>
                    </div>
                    <span class="panel-badge">Your settings</span>
                </div>

                <div class="profile-hero">
                    <div class="profile-avatar profile-avatar--large">${escapeHtml(core.state.account.displayName.slice(0, 2).toUpperCase())}</div>
                    <div>
                        <div class="profile-state">Fantasy manager</div>
                        <h3>${escapeHtml(core.state.account.displayName)}</h3>
                        <p>Account ID · ${escapeHtml(accountId)}</p>
                    </div>
                </div>

                <form class="profile-editor" data-action="profile-save">
                    <label><span>Display name</span><input name="displayName" type="text" value="${escapeHtml(core.state.account.displayName)}" maxlength="48" required></label>
                    <label><span>Profile note</span><textarea name="bio" maxlength="180" placeholder="A short line for your fantasy profile">${escapeHtml(core.state.account.bio)}</textarea></label>
                    <label><span>Payout network</span>
                        <select name="payoutNetwork">
                            <option value="" ${!core.state.account.payoutNetwork ? 'selected' : ''}>Choose a network</option>
                            <option value="bnb-smart-chain-bep20-usdt" ${core.state.account.payoutNetwork === 'bnb-smart-chain-bep20-usdt' ? 'selected' : ''}>BNB Smart Chain · BEP-20 USDT</option>
                        </select>
                    </label>
                    <label><span>Payout wallet address</span>
                        <input name="payoutAddress" type="text" inputmode="text" autocomplete="off"
                            value="${escapeHtml(core.state.account.payoutAddress)}" maxlength="42"
                            pattern="0x[a-fA-F0-9]{40}" placeholder="0x…" aria-describedby="walletAddressHelp">
                    </label>
                    <p id="walletAddressHelp" class="panel-caption">Use an address on the selected network. Never share your recovery phrase or private key.</p>
                    ${core.state.profileError ? `<p class="forum-error" role="alert">${escapeHtml(core.state.profileError)}</p>` : ''}
                    ${core.state.progressionError ? `<p class="forum-error" role="alert">Progress could not be synced: ${escapeHtml(core.state.progressionError)}</p>` : ''}
                    ${core.state.profileSaved ? '<p class="profile-save-status" role="status">Profile saved.</p>' : ''}
                    <button type="submit" class="action-btn" ${!core.state.authenticated || core.state.profileSaving ? 'disabled' : ''}>
                        ${core.state.profileSaving ? 'Saving…' : core.state.authenticated ? 'Save profile' : 'Sign in to save'}
                    </button>
                </form>
                ${!core.state.authenticated ? '<p class="panel-caption">Sign in to save your profile and wallet address to your account.</p>' : ''}

                <div class="metric-grid metric-grid--profile">
                    <div><span>Progression</span><strong>${core.getProgressionLabel()}</strong></div>
                    <div><span>Stars</span><strong>${'★'.repeat(Math.ceil(core.getProgressionPercent() / 10))}${'☆'.repeat(10 - Math.ceil(core.getProgressionPercent() / 10))}</strong></div>
                    <div><span>Account</span><strong>Active</strong></div>
                </div>
            </article>

            <aside class="claimed-earnings" aria-labelledby="claimedRevenueTitle">
                <div>
                    <p class="eyebrow">Goal Diggers wallet</p>
                    <h2 id="claimedRevenueTitle">Coins</h2>
                </div>
                ${core.state.walletError ? `<p class="forum-error" role="alert">${escapeHtml(core.state.walletError)}</p>` : ''}
                <div class="claimed-balance">
                    <span class="claimed-balance__label">Coin balance</span>
                    <strong class="claimed-balance__value" data-value="${escapeHtml(coins)}" data-visible="false" data-coin-balance>••••</strong>
                    <button type="button" class="claimed-balance__toggle" data-action="reveal-wallet-balance"
                        aria-label="Reveal coin balance">Reveal</button>
                </div>
                <p class="panel-caption">Available earnings: $${escapeHtml(availableEarnings)} USD</p>
                <p class="panel-caption">${escapeHtml(conversionText)}</p>
                ${core.state.walletConversionError ? `<p class="forum-error" role="alert">${escapeHtml(core.state.walletConversionError)}</p>` : ''}
                ${core.state.walletConversionMessage ? `<p class="profile-save-status" role="status">${escapeHtml(core.state.walletConversionMessage)}</p>` : ''}
                <button type="button" class="action-btn" data-action="convert-funded-coins"
                    ${canConvert ? '' : 'disabled'}>
                    ${core.state.walletConverting ? 'Converting…' : 'Convert funded coins'}
                </button>
            </aside>
        </section>
    `;
}
