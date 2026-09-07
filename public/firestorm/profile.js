import { escapeHtml } from './ui.js';

export function renderProfileRoute(core) {
    const walletBalance = core.getWalletBalance();
    const pendingRevenue = core.getPendingRevenue();
    const claimedRevenue = core.getClaimedRevenue();
    const withdrawable = core.getWithdrawableBalance();

    return `
        <section class="route-grid route-grid--profile">
            <article class="route-panel route-panel--wide">
                <div class="route-panel__head">
                    <div>
                        <p class="eyebrow">Private profile</p>
                        <h2>Identity & account</h2>
                    </div>
                    <span class="panel-badge">Local agent</span>
                </div>

                <div class="profile-hero">
                    <div class="profile-avatar profile-avatar--large">${escapeHtml(core.state.guestId.slice(0, 2).toUpperCase())}</div>
                    <div>
                        <div class="profile-state">${escapeHtml(core.getKycSummary())}</div>
                        <h3>${escapeHtml(core.state.account.displayName)}</h3>
                        <p>${escapeHtml(core.state.guestId)} · ${escapeHtml(core.state.account.accountLock)}</p>
                    </div>
                </div>

                <div class="profile-editor">
                    <label><span>Display name</span><input type="text" value="${escapeHtml(core.state.account.displayName)}" data-action="profile-field" data-field="displayName" maxlength="48"></label>
                    <label><span>Profile note</span><textarea data-action="profile-field" data-field="bio" maxlength="180" placeholder="A short line for your fantasy profile">${escapeHtml(core.state.account.bio)}</textarea></label>
                </div>

                <div class="metric-grid metric-grid--profile">
                    <div><span>Progression</span><strong>${core.getProgressionLabel()}</strong></div>
                    <div><span>Stars</span><strong>${'★'.repeat(Math.ceil(core.getProgressionPercent() / 10))}${'☆'.repeat(10 - Math.ceil(core.getProgressionPercent() / 10))}</strong></div>
                    <div><span>Identity</span><strong>${escapeHtml(core.getKycSummary())}</strong></div>
                    <div><span>Account lock</span><strong>Active</strong></div>
                </div>

                <div class="profile-actions">
                    <button type="button" class="action-btn action-btn--ghost" data-action="set-kyc" data-status="pending">Start KYC</button>
                </div>
            </article>

            <aside class="route-stack">
                <article class="route-panel">
                    <div class="route-panel__head">
                        <div>
                            <p class="eyebrow">Wager wallet</p>
                            <h2>Earned-only coins</h2>
                        </div>
                    </div>

                    <div class="wallet-card">
                        <div>
                            <span>Spendable coins</span>
                            <strong>${core.formatDollars(walletBalance)}</strong>
                            <small>${walletBalance.toFixed(1)} coins</small>
                        </div>
                        <div>
                            <span>Pending revenue</span>
                            <strong>${core.formatDollars(pendingRevenue)}</strong>
                            <small>${pendingRevenue.toFixed(1)} coins</small>
                        </div>
                        <div>
                            <span>Claimed revenue</span>
                            <strong>${core.formatDollars(claimedRevenue)}</strong>
                            <small>${claimedRevenue.toFixed(1)} coins</small>
                        </div>
                        <div>
                            <span>Withdrawable</span>
                            <strong>${core.formatDollars(withdrawable)}</strong>
                            <small>${withdrawable.toFixed(1)} coins</small>
                        </div>
                    </div>
                    <p class="wallet-rate">Internal redemption rate: 100 coins = $1.00 USD. This is a platform credit rate, not a live crypto exchange rate.</p>

                    <div class="wallet-switch">
                        <div>
                            <strong>Skip and wait</strong>
                            <span>Keep revenue pending until you claim it for wagering.</span>
                        </div>
                        <button type="button" class="action-btn action-btn--ghost" data-action="toggle-skip-mode" data-mode="true">Wait for revenue</button>
                        <button type="button" class="action-btn action-btn--ghost" data-action="toggle-skip-mode" data-mode="false">Auto-credit now</button>
                    </div>

                    <div class="profile-actions">
                        <button type="button" class="action-btn" data-action="claim-revenue">Claim revenue</button>
                        <button type="button" class="action-btn action-btn--ghost" data-action="request-withdrawal">Request withdrawal</button>
                    </div>
                </article>

                <article class="route-panel">
                    <div class="route-panel__head">
                        <div>
                            <p class="eyebrow">Identity control</p>
                            <h2>Withdrawal gate</h2>
                        </div>
                    </div>

                    <div class="identity-stack">
                        <div class="identity-step">
                            <span>1</span>
                            <div>
                                <strong>One account, one clearance</strong>
                                <p>Duplicate-account controls belong to the identity service, not to game play.</p>
                            </div>
                        </div>
                        <div class="identity-step">
                            <span>2</span>
                            <div>
                                <strong>Universal document check</strong>
                                <p>Driver’s license, passport, or government ID can be submitted for one-time review.</p>
                            </div>
                        </div>
                        <div class="identity-step">
                            <span>3</span>
                            <div>
                                <strong>Wallet routes</strong>
                                <p>Saved assets and networks are visible only in this private account context.</p>
                            </div>
                        </div>
                    </div>

                    <div class="wallet-addresses">
                        ${core.state.account.wallets.length ? core.state.account.wallets.map((wallet) => `
                            <div class="wallet-row">
                                <select aria-label="Wallet type" data-action="wallet-field" data-wallet-id="${escapeHtml(wallet.id)}" data-field="asset">
                                    ${['USDT', 'USDC', 'BTC', 'ETH'].map((asset) => `<option value="${asset}" ${wallet.asset === asset ? 'selected' : ''}>${asset} wallet</option>`).join('')}
                                </select>
                                <select aria-label="Network" data-action="wallet-field" data-wallet-id="${escapeHtml(wallet.id)}" data-field="network">
                                    ${['Ethereum', 'BNB Smart Chain', 'Tron', 'Polygon', 'Bitcoin'].map((network) => `<option value="${network}" ${wallet.network === network ? 'selected' : ''}>${network}</option>`).join('')}
                                </select>
                                <input type="text" value="${escapeHtml(wallet.address)}" placeholder="Wallet address" aria-label="Wallet address" data-action="wallet-field" data-wallet-id="${escapeHtml(wallet.id)}" data-field="address">
                                <button type="button" class="action-btn action-btn--ghost" data-action="remove-wallet" data-wallet-id="${escapeHtml(wallet.id)}">Remove</button>
                            </div>
                        `).join('') : '<div class="empty-state">No wallet routes saved.</div>'}
                    </div>
                    <div class="profile-actions"><button type="button" class="action-btn action-btn--ghost" data-action="add-wallet">Add wallet route</button></div>
                </article>
            </aside>
        </section>
    `;
}
