import { escapeHtml } from '../ui.js';

export function renderProfileRoute(core) {
    const walletBalance = core.getWalletBalance();
    const withdrawable = core.getWithdrawableBalance();
    const walletStatus = core.state.walletStatus;
    const isDemoWallet = walletStatus === 'demo';
    const isLiveWallet = walletStatus === 'ready';
    const walletAmounts = core.getWalletDetailAmounts();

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
                    <button type="button" class="action-btn action-btn--ghost" data-action="open-kyc">Start KYC</button>
                </div>
            </article>

            <aside class="route-stack">
                <article class="route-panel">
                    <div class="route-panel__head">
                        <div>
                            <p class="eyebrow">Wager wallet</p>
                            <h2>Wallet balance</h2>
                        </div>
                        <button type="button" class="action-btn action-btn--ghost" data-action="refresh-wallet">Refresh</button>
                    </div>

                    <p class="wallet-status" role="status">${escapeHtml(core.getWalletStatusLabel())}</p>
                    ${walletStatus === 'unavailable' ? '<p class="empty-state">Your balance is hidden until the wallet can be reached. Demo values are never shown as your real balance.</p>' : ''}
                    <div class="wallet-card">
                        <div>
                            <span>${isDemoWallet ? 'Demo spendable coins' : 'Available earnings'}</span>
                            <strong>${escapeHtml(core.getAvailableEarningsFormatted())}</strong>
                        </div>
                        <div>
                            <span>${isDemoWallet ? 'Demo pending revenue' : 'Pending withdrawal'}</span>
                            <strong>${escapeHtml(core.getPendingWithdrawalFormatted())}</strong>
                        </div>
                        <div>
                            <span>${isDemoWallet ? 'Demo withdrawable' : 'Coins / withdrawable'}</span>
                            <strong>${isDemoWallet ? withdrawable.toFixed(0) : isLiveWallet ? `${walletBalance.toFixed(0)} coins · not enabled` : '—'}</strong>
                        </div>
                    </div>

                    ${isLiveWallet ? `
                    <div class="identity-stack">
                        <div class="identity-step"><span>•</span><div><strong>Locked earnings</strong><p>${escapeHtml(walletAmounts.locked)}</p></div></div>
                        <div class="identity-step"><span>•</span><div><strong>Escrowed wagers</strong><p>${escapeHtml(walletAmounts.escrowed)}</p></div></div>
                        <div class="identity-step"><span>•</span><div><strong>Paid out to date</strong><p>${escapeHtml(walletAmounts.paidOut)}</p></div></div>
                    </div>` : ''}

                    ${isDemoWallet ? `<div class="wallet-switch">
                        <div>
                            <strong>Local demo only</strong>
                            <span>These controls change sample values in this browser, not real funds.</span>
                        </div>
                        <button type="button" class="action-btn action-btn--ghost" data-action="toggle-skip-mode" data-mode="true">Wait for revenue</button>
                        <button type="button" class="action-btn action-btn--ghost" data-action="toggle-skip-mode" data-mode="false">Auto-credit now</button>
                    </div>` : ''}
                    <div class="profile-actions">
                        ${isDemoWallet ? `
                            <button type="button" class="action-btn" data-action="claim-revenue">Claim demo revenue</button>
                            <button type="button" class="action-btn action-btn--ghost" data-action="request-withdrawal">Request demo withdrawal</button>
                        ` : '<p>Claiming, wagering, and withdrawals are unavailable until real wallet transactions are connected.</p>'}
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
                                <input type="text" value="${escapeHtml(wallet.asset)}" aria-label="Asset" data-action="wallet-field" data-wallet-id="${escapeHtml(wallet.id)}" data-field="asset">
                                <input type="text" value="${escapeHtml(wallet.network)}" aria-label="Network" data-action="wallet-field" data-wallet-id="${escapeHtml(wallet.id)}" data-field="network">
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
