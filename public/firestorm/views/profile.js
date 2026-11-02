import { escapeHtml } from '../ui.js';

export function renderProfileRoute(core) {
    const wallet = core.state.wallet;
    const walletRecordAvailable = core.state.authenticated
        && core.state.walletExists
        && !core.state.walletError;
    const hasCoins = walletRecordAvailable
        && Object.prototype.hasOwnProperty.call(wallet, 'coins')
        && Number.isFinite(Number(wallet.coins))
        && Number(wallet.coins) >= 0;
    const coins = hasCoins
        ? new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(Number(wallet.coins))
        : '—';
    const fundedCoins = Number.isSafeInteger(Number(wallet.fundedCoins)) && Number(wallet.fundedCoins) >= 0
        ? Number(wallet.fundedCoins)
        : 0;
    const availableEarnings = walletRecordAvailable
        && Number.isSafeInteger(Number(wallet.availableEarningsMinor))
        && Number(wallet.availableEarningsMinor) >= 0
        ? (Number(wallet.availableEarningsMinor) / 100).toFixed(2)
        : '—';
    const availableEarningsMinor = Number.isSafeInteger(Number(wallet.availableEarningsMinor))
        && Number(wallet.availableEarningsMinor) >= 0
        ? Number(wallet.availableEarningsMinor)
        : 0;
    const escrowedWagersMinor = Number.isSafeInteger(Number(wallet.escrowedWagersMinor))
        && Number(wallet.escrowedWagersMinor) >= 0
        ? Number(wallet.escrowedWagersMinor)
        : 0;
    const withdrawalCapacityMinor = Number.isSafeInteger(Number(wallet.withdrawalCapacityMinor))
        && Number(wallet.withdrawalCapacityMinor) >= 0
        ? Number(wallet.withdrawalCapacityMinor)
        : availableEarningsMinor;
    const conversion = wallet.conversionPreview;
    const conversionText = conversion?.available
        ? `Conversion balance: ${fundedCoins.toLocaleString()} credits · ${conversion.usdtAmount} USDT available for conversion.`
        : 'Funded balance is unavailable for conversion.';
    const canConvert = core.state.authenticated
        && fundedCoins >= Number(conversion?.minimumWithdrawalCredits || 300)
        && !core.state.walletConverting;
    const validPayoutAddress = core.state.account.payoutNetwork === 'bnb-smart-chain-bep20-usdt'
        && /^0x[a-fA-F0-9]{40}$/.test(core.state.account.payoutAddress);
    const canRequestWithdrawal = core.state.authenticated
        && walletRecordAvailable
        && withdrawalCapacityMinor >= 300
        && validPayoutAddress
        && !core.state.withdrawalRequesting;
    const engagementActivity = core.state.engagementActivity;
    const engagementTotal = Number.isSafeInteger(engagementActivity?.totalEvents)
        ? engagementActivity.totalEvents
        : 0;
    const engagementThisMonth = Number.isSafeInteger(engagementActivity?.eventsThisMonth)
        ? engagementActivity.eventsThisMonth
        : 0;
    const identity = core.state.accountIdentity;
    const accountId = identity?.accountId || core.state.currentUserId || core.state.guestId;
    const requests = Array.isArray(core.state.withdrawalRequests) ? core.state.withdrawalRequests : [];
    const withdrawalHistory = requests.length
        ? `<ol class="withdrawal-history">${requests.map((request) => `
            <li>
                <span>$${(Number(request.amountMinor) / 100).toFixed(2)} USDT</span>
                <strong>${escapeHtml(String(request.status || 'REQUESTED').replaceAll('_', ' '))}</strong>
                ${request.txHash ? `<code>${escapeHtml(request.txHash)}</code>` : ''}
            </li>`).join('')}</ol>`
        : '<p class="panel-caption">No withdrawal requests yet.</p>';
    const ledgerEntries = Array.isArray(core.state.walletLedgerEntries)
        ? core.state.walletLedgerEntries
        : [];
    const earningsHistory = ledgerEntries.length
        ? `<ol class="withdrawal-history">${ledgerEntries.map((entry) => {
            const type = String(entry.type || 'UNKNOWN');
            const amount = Number.isSafeInteger(Number(entry.amountMinor)) && Number(entry.amountMinor) >= 0
                ? Number(entry.amountMinor)
                : 0;
            const description = type === 'NATIVE_ACTIVITY_CREDIT'
                ? `+${Number(entry.coinsCredited) || 0} coin from app activity`
                : type === 'ACTIVITY_REWARD_CREDIT'
                    ? `+${amount} funded credits`
                : type === 'ACTIVITY_REWARD_CAPPED'
                    ? 'Daily activity limit reached'
                    : type === 'FUNDED_REWARD_CREDIT'
                        ? `+${amount} funded credits`
                        : type === 'COIN_CONVERSION_CREDIT'
                            ? `${Number(entry.coinsConverted) || 0} credits converted · +$${(amount / 100).toFixed(2)} available`
                            : type === 'WAGER_STAKE_DEBIT'
                                ? `Wager stake reserved · ${Number(entry.coinStake) || 0} coins + $${((Number(entry.earningsStakeMinor) || 0) / 100).toFixed(2)} earnings`
                                : type === 'WAGER_REFUND'
                                    ? `Wager refunded · ${Number(entry.coinStake) || 0} coins + $${((Number(entry.earningsStakeMinor) || 0) / 100).toFixed(2)} earnings returned`
                                    : type === 'WAGER_SETTLEMENT'
                                        ? amount > 0
                                            ? `Wager settled · $${(amount / 100).toFixed(2)} earnings credited`
                                            : `Wager settled · $${((Number(entry.wagerStakeMinor) || 0) / 100).toFixed(2)} equivalent stake lost`
                                        : `${entry.currency || 'USD'} ${(amount / 100).toFixed(2)}`;
            const timestamp = entry.createdAt ? new Date(entry.createdAt) : null;
            const dateText = timestamp && Number.isFinite(timestamp.getTime())
                ? timestamp.toLocaleString()
                : 'Date unavailable';
            return `<li><span>${escapeHtml(description)}</span><strong>${escapeHtml(type.replaceAll('_', ' '))}</strong><small>${escapeHtml(dateText)}</small></li>`;
        }).join('')}</ol>`
        : '<p class="panel-caption">No earnings ledger entries yet.</p>';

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
                        ${identity?.email ? `<p>Sign-in email · ${escapeHtml(identity.email)}${identity.emailVerified ? ' · verified' : ''}</p>` : ''}
                        ${identity?.projectId ? `<p>Firebase project · ${escapeHtml(identity.projectId)}</p>` : ''}
                        ${identity?.signInProvider ? `<p>Last sign-in method · ${escapeHtml(identity.signInProvider)}</p>` : ''}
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
                ${core.state.authenticated && !core.state.walletError && !core.state.walletExists
                    ? '<p class="panel-caption" role="status">No wallet record is linked to this Firebase sign-in. Check the email and Account ID above; no financial history has been moved.</p>'
                    : ''}
                <div class="claimed-balance">
                    <span class="claimed-balance__label">Coin balance</span>
                    <strong class="claimed-balance__value" data-value="${escapeHtml(coins)}" data-visible="false" data-coin-balance>••••</strong>
                    <button type="button" class="claimed-balance__toggle" data-action="reveal-wallet-balance"
                        aria-label="Reveal coin balance">Reveal</button>
                </div>
                <h3>Recorded community activity</h3>
                ${core.state.engagementError
                    ? `<p class="forum-error" role="alert">${escapeHtml(core.state.engagementError)}</p>`
                    : engagementActivity
                        ? `<p class="panel-caption">${engagementTotal.toLocaleString()} server-recorded events · ${engagementThisMonth.toLocaleString()} this month.</p>`
                        : '<p class="panel-caption">Community activity measurement is unavailable.</p>'}
                <p class="panel-caption">Each authenticated navigation or general app action credits one coin. Squad, lineup, and transfer operations do not earn coins. Community activity is shown separately.</p>
                <p class="panel-caption">Available earnings: ${availableEarnings === '—' ? '—' : `$${escapeHtml(availableEarnings)}`} USD</p>
                <p class="panel-caption">Reserved for wagers: ${walletRecordAvailable ? `$${(escrowedWagersMinor / 100).toFixed(2)} USD equivalent` : '—'}. Reserved stakes cannot be converted or withdrawn.</p>
                <p class="panel-caption">${escapeHtml(conversionText)}</p>
                ${core.state.walletConversionError ? `<p class="forum-error" role="alert">${escapeHtml(core.state.walletConversionError)}</p>` : ''}
                ${core.state.walletConversionMessage ? `<p class="profile-save-status" role="status">${escapeHtml(core.state.walletConversionMessage)}</p>` : ''}
                <button type="button" class="action-btn" data-action="convert-funded-coins"
                    ${canConvert ? '' : 'disabled'}>
                    ${core.state.walletConverting ? 'Converting…' : 'Convert funded coins'}
                </button>
                <hr>
                <h3>Request a withdrawal</h3>
                <p class="panel-caption">BEP-20 USDT on BNB Smart Chain only. Minimum $3.00. Requests use available earnings first, then the coin balance at the current conversion rate; authorized review is required.</p>
                ${!validPayoutAddress && core.state.authenticated
                    ? '<p class="panel-caption">Save a valid BNB Smart Chain payout address in your profile before requesting.</p>'
                    : ''}
                ${core.state.withdrawalError ? `<p class="forum-error" role="alert">${escapeHtml(core.state.withdrawalError)}</p>` : ''}
                ${core.state.withdrawalMessage ? `<p class="profile-save-status" role="status">${escapeHtml(core.state.withdrawalMessage)}</p>` : ''}
                <form data-action="withdrawal-request">
                    <label><span>Amount (USD)</span>
                        <input name="amount" type="number" min="3.00" max="${(withdrawalCapacityMinor / 100).toFixed(2)}"
                            step="0.01" inputmode="decimal" required
                            ${canRequestWithdrawal ? '' : 'disabled'}>
                    </label>
                    <button type="submit" class="action-btn" ${canRequestWithdrawal ? '' : 'disabled'}>
                        ${core.state.withdrawalRequesting ? 'Submitting…' : 'Request withdrawal'}
                    </button>
                </form>
                <h3>Withdrawal history</h3>
                ${withdrawalHistory}
                <h3>Earnings history</h3>
                ${core.state.walletError
                    ? '<p class="panel-caption">Earnings history is unavailable while the wallet service is offline.</p>'
                    : earningsHistory}
            </aside>
        </section>
    `;
}
