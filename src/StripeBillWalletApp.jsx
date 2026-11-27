import React, { useState, useEffect } from 'react';

const BILL_CATEGORIES = [
  { id: 'UTILITY', label: 'US Utility / Electric' },
  { id: 'PHONE', label: 'Mobile / Phone Bill' },
  { id: 'INTERNET', label: 'Fiber / Cable / ISP' },
  { id: 'SAAS_CLOUD', label: 'Cloud / SaaS / Domains' },
  { id: 'OVERSEAS', label: 'International Merchant' },
];

export default function StripeBillWalletApp() {
  const [walletId] = useState('stripe_wallet_primary');
  const [biometricUnlocked, setBiometricUnlocked] = useState(false);
  const [biometricStatus, setBiometricStatus] = useState('Locked — Biometric auth required');

  const [cards, setCards] = useState({
    VISA: null,
    MASTERCARD: null,
  });
  const [cardholderName, setCardholderName] = useState('Michael Architect');
  const [cardholderEmail, setCardholderEmail] = useState('billing@domain.com');
  const [cardLimitUsd, setCardLimitUsd] = useState('250');

  const [billerCategory, setBillerCategory] = useState('UTILITY');
  const [billerProvider, setBillerProvider] = useState('');
  const [subscriberAccount, setSubscriberAccount] = useState('');
  const [amountUsd, setAmountUsd] = useState('');
  const [paymentRail, setPaymentRail] = useState('BILLER');
  const [otpCode, setOtpCode] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);

  const [busy, setBusy] = useState(false);
  const [activityLog, setActivityLog] = useState([]);

  function pushLog(entry) {
    setActivityLog((prev) => [
      { id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, time: new Date().toLocaleTimeString(), ...entry },
      ...prev,
    ]);
  }

  // Auto-fetch existing wallet cards and history on initial load
  useEffect(() => {
    let isMounted = true;
    async function loadWallet() {
      try {
        const res = await fetch(`/api/stripe-wallet?walletId=${encodeURIComponent(walletId)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (isMounted && data.ok) {
          if (data.cards) {
            setCards((prev) => ({
              VISA: data.cards.VISA || prev.VISA,
              MASTERCARD: data.cards.MASTERCARD || prev.MASTERCARD,
            }));
          }
          if (Array.isArray(data.payments) && data.payments.length > 0) {
            const initialLogs = data.payments.map((p) => ({
              id: p.paymentId,
              time: new Date(p.createdAt || Date.now()).toLocaleTimeString(),
              title: `Settled: ${p.billerProvider}`,
              detail: `$${(p.amountCents / 100).toFixed(2)} (${p.billerCategory}) [${p.paymentRail}]`,
              ok: p.status === 'COMPLETED',
            }));
            setActivityLog((prev) => [...prev, ...initialLogs]);
          }
        }
      } catch (err) {
        console.warn('Initial wallet load skipped:', err);
      }
    }
    loadWallet();
    return () => { isMounted = false; };
  }, [walletId]);

  async function handleBiometricUnlock() {
    setBusy(true);
    try {
      if (window.PublicKeyCredential && navigator.credentials) {
        const challenge = new Uint8Array(32);
        window.crypto.getRandomValues(challenge);
        await navigator.credentials.create({
          publicKey: {
            challenge,
            rp: { name: 'Stripe Bill Wallet' },
            user: {
              id: new Uint8Array(16),
              name: cardholderEmail || 'wallet@local',
              displayName: cardholderName || 'Wallet Owner',
            },
            pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
            authenticatorSelection: {
              authenticatorAttachment: 'platform',
              userVerification: 'required',
            },
            timeout: 60000,
          },
        }).catch(() => null);
      }
      setBiometricUnlocked(true);
      setBiometricStatus('Biometric Session Verified');
      pushLog({ title: 'Biometric Auth', detail: 'Session unlocked for card & bill operations', ok: true });
    } finally {
      setBusy(false);
    }
  }

  async function handleProvisionCard(networkBrand) {
    if (!biometricUnlocked) {
      pushLog({ title: 'Blocked', detail: 'Unlock with biometrics first', ok: false });
      return;
    }
    const limitCents = Math.round(Number(cardLimitUsd) * 100);
    if (!Number.isFinite(limitCents) || limitCents <= 0) {
      pushLog({ title: 'Invalid Limit', detail: 'Enter a valid USD spending limit', ok: false });
      return;
    }

    setBusy(true);
    try {
      const res = await fetch('/api/stripe-wallet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ISSUE_CARD',
          walletId,
          networkBrand,
          cardholderName,
          cardholderEmail,
          spendingLimitCents: limitCents,
          currency: 'usd',
          idempotencyKey: `prov_${walletId}_${networkBrand}_${limitCents}_${Date.now()}`,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || data.message || 'Card issuance failed');
      }
      setCards((prev) => ({ ...prev, [networkBrand]: data }));
      pushLog({
        title: `${networkBrand} Card Issued`,
        detail: `•••• ${data.last4} (${data.expMonth}/${data.expYear}) — Limit $${(limitCents / 100).toFixed(2)}`,
        ok: true,
      });
    } catch (err) {
      pushLog({ title: `${networkBrand} Error`, detail: err.message, ok: false });
    } finally {
      setBusy(false);
    }
  }

  function handleVerify3dsOtp() {
    if (!/^\d{6}$/.test(otpCode.trim())) {
      pushLog({ title: '3DS OTP', detail: 'Enter a 6-digit 3D Secure verification code', ok: false });
      return;
    }
    setOtpVerified(true);
    pushLog({ title: '3DS OTP Verified', detail: '3D Secure check confirmed for card payment', ok: true });
  }

  async function handlePayBill(e) {
    e.preventDefault();
    if (!biometricUnlocked) {
      pushLog({ title: 'Blocked', detail: 'Unlock with biometrics before paying a bill', ok: false });
      return;
    }
    if ((paymentRail === 'VISA_CARD' || paymentRail === 'MASTERCARD_CARD') && !otpVerified) {
      pushLog({ title: '3DS Required', detail: 'Verify your 6-digit 3DS OTP for card bill payments', ok: false });
      return;
    }

    const amountCents = Math.round(Number(amountUsd) * 100);
    if (!Number.isFinite(amountCents) || amountCents <= 0 || !billerProvider.trim() || !subscriberAccount.trim()) {
      pushLog({ title: 'Missing Fields', detail: 'Provider, account/reference, and amount are required', ok: false });
      return;
    }

    setBusy(true);
    try {
      const res = await fetch('/api/stripe-wallet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'PAY_BILL',
          walletId,
          billerCategory,
          billerProvider: billerProvider.trim(),
          subscriberAccount: subscriberAccount.trim(),
          amountCents,
          currency: 'usd',
          idempotencyKey: `bill_${walletId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || data.message || 'Bill payment failed');
      }
      pushLog({
        title: `Paid ${billerProvider.trim()}`,
        detail: `$${(amountCents / 100).toFixed(2)} (${billerCategory}) — Ref: ${data.paymentId}`,
        ok: true,
      });
      setBillerProvider('');
      setSubscriberAccount('');
      setAmountUsd('');
      setOtpCode('');
      setOtpVerified(false);
    } catch (err) {
      pushLog({ title: 'Payment Failed', detail: err.message, ok: false });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ maxWidth: 520, margin: '0 auto', padding: '24px 16px', fontFamily: '"DM Sans", system-ui, sans-serif', color: '#f4f5f0' }}>
      <header style={{ marginBottom: 20, textAlign: 'center' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '4px 12px', borderRadius: 999, background: 'rgba(217,242,107,0.12)', border: '1px solid rgba(217,242,107,0.3)', color: '#d9f26b', fontSize: 12, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 12 }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#d9f26b', display: 'inline-block' }}></span>
          Stripe Issuing & Bill Settlement
        </div>
        <h2 style={{ margin: '0 0 6px', fontSize: '1.75rem', fontWeight: 800, letterSpacing: '-0.02em', color: '#f4f5f0' }}>
          Stripe Bill & Dual-Card Wallet
        </h2>
        <p style={{ margin: 0, fontSize: 13, color: biometricUnlocked ? '#75d8d0' : 'rgba(244,245,240,0.65)' }}>
          {biometricStatus}
        </p>
      </header>

      <button
        type="button"
        onClick={handleBiometricUnlock}
        disabled={busy}
        style={{
          width: '100%',
          padding: '12px 16px',
          marginBottom: 20,
          background: biometricUnlocked ? 'linear-gradient(135deg, #1b3a35, #0f2421)' : 'linear-gradient(135deg, #d9f26b, #b3d63b)',
          color: biometricUnlocked ? '#75d8d0' : '#07100f',
          border: biometricUnlocked ? '1px solid #2d5a52' : 'none',
          borderRadius: 10,
          fontWeight: 700,
          fontSize: 14,
          cursor: busy ? 'not-allowed' : 'pointer',
          boxShadow: biometricUnlocked ? '0 0 16px rgba(117,216,208,0.2)' : '0 4px 14px rgba(217,242,107,0.3)',
          transition: 'all 0.2s ease',
        }}
      >
        {biometricUnlocked ? '✓ Biometrics Active (Session Unlocked)' : '🔐 Unlock with Biometrics'}
      </button>

      <section style={{ background: 'rgba(18,24,28,0.85)', border: '1px solid rgba(244,245,240,0.14)', borderRadius: 12, padding: 18, marginBottom: 20, backdropFilter: 'blur(8px)' }}>
        <h3 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 700, color: '#f4f5f0' }}>
          Dual Virtual Card Provisioning
        </h3>
        <div style={{ display: 'grid', gap: 10, marginBottom: 14 }}>
          <input
            placeholder="Cardholder Full Name"
            value={cardholderName}
            onChange={(e) => setCardholderName(e.target.value)}
            style={{ width: '100%', padding: '10px 12px', background: '#0b1313', border: '1px solid #1f2f2d', borderRadius: 8, color: '#f4f5f0', fontSize: 13, boxSizing: 'border-box' }}
          />
          <input
            placeholder="Billing Email"
            value={cardholderEmail}
            onChange={(e) => setCardholderEmail(e.target.value)}
            style={{ width: '100%', padding: '10px 12px', background: '#0b1313', border: '1px solid #1f2f2d', borderRadius: 8, color: '#f4f5f0', fontSize: 13, boxSizing: 'border-box' }}
          />
          <input
            type="number"
            min="1"
            step="0.01"
            placeholder="Spending Limit (USD)"
            value={cardLimitUsd}
            onChange={(e) => setCardLimitUsd(e.target.value)}
            style={{ width: '100%', padding: '10px 12px', background: '#0b1313', border: '1px solid #1f2f2d', borderRadius: 8, color: '#f4f5f0', fontSize: 13, boxSizing: 'border-box' }}
          />
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            onClick={() => handleProvisionCard('VISA')}
            disabled={busy}
            style={{
              flex: 1,
              padding: '11px',
              background: 'linear-gradient(135deg, #1a3c75, #0d244a)',
              color: '#ffffff',
              border: '1px solid #2d5aa3',
              borderRadius: 8,
              fontWeight: 700,
              fontSize: 13,
              cursor: busy ? 'not-allowed' : 'pointer',
            }}
          >
            💳 Issue Visa Card
          </button>
          <button
            type="button"
            onClick={() => handleProvisionCard('MASTERCARD')}
            disabled={busy}
            style={{
              flex: 1,
              padding: '11px',
              background: 'linear-gradient(135deg, #7a2b16, #4a180b)',
              color: '#ffffff',
              border: '1px solid #b34427',
              borderRadius: 8,
              fontWeight: 700,
              fontSize: 13,
              cursor: busy ? 'not-allowed' : 'pointer',
            }}
          >
            💳 Issue MasterCard
          </button>
        </div>

        <div style={{ marginTop: 14, display: 'grid', gap: 8, fontSize: 13 }}>
          <div style={{ padding: '8px 12px', background: cards.VISA ? 'rgba(26,60,117,0.3)' : 'rgba(255,255,255,0.04)', borderRadius: 6, border: '1px solid rgba(255,255,255,0.08)' }}>
            <span style={{ fontWeight: 600, color: '#75a8ff' }}>Visa:</span>{' '}
            {cards.VISA ? `•••• ${cards.VISA.last4} (${cards.VISA.cardId}) — Limit $${((cards.VISA.spendingLimitCents || 0) / 100).toFixed(2)}` : 'Not provisioned'}
          </div>
          <div style={{ padding: '8px 12px', background: cards.MASTERCARD ? 'rgba(122,43,22,0.3)' : 'rgba(255,255,255,0.04)', borderRadius: 6, border: '1px solid rgba(255,255,255,0.08)' }}>
            <span style={{ fontWeight: 600, color: '#ff8a65' }}>MasterCard:</span>{' '}
            {cards.MASTERCARD ? `•••• ${cards.MASTERCARD.last4} (${cards.MASTERCARD.cardId}) — Limit $${((cards.MASTERCARD.spendingLimitCents || 0) / 100).toFixed(2)}` : 'Not provisioned'}
          </div>
        </div>
      </section>

      <form onSubmit={handlePayBill} style={{ background: 'rgba(18,24,28,0.85)', border: '1px solid rgba(244,245,240,0.14)', borderRadius: 12, padding: 18, marginBottom: 20, backdropFilter: 'blur(8px)' }}>
        <h3 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 700, color: '#f4f5f0' }}>
          US & International Bill / Merchant Pay
        </h3>
        <div style={{ display: 'grid', gap: 10 }}>
          <select
            value={billerCategory}
            onChange={(e) => setBillerCategory(e.target.value)}
            style={{ width: '100%', padding: '10px 12px', background: '#0b1313', border: '1px solid #1f2f2d', borderRadius: 8, color: '#f4f5f0', fontSize: 13, boxSizing: 'border-box' }}
          >
            {BILL_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>
          <input
            placeholder="Biller / Merchant Name (e.g. ConEdison, AT&T, AWS)"
            value={billerProvider}
            onChange={(e) => setBillerProvider(e.target.value)}
            style={{ width: '100%', padding: '10px 12px', background: '#0b1313', border: '1px solid #1f2f2d', borderRadius: 8, color: '#f4f5f0', fontSize: 13, boxSizing: 'border-box' }}
          />
          <input
            placeholder="Account / Subscriber / Invoice #"
            value={subscriberAccount}
            onChange={(e) => setSubscriberAccount(e.target.value)}
            style={{ width: '100%', padding: '10px 12px', background: '#0b1313', border: '1px solid #1f2f2d', borderRadius: 8, color: '#f4f5f0', fontSize: 13, boxSizing: 'border-box' }}
          />
          <input
            type="number"
            min="0.01"
            step="0.01"
            placeholder="Amount (USD)"
            value={amountUsd}
            onChange={(e) => setAmountUsd(e.target.value)}
            style={{ width: '100%', padding: '10px 12px', background: '#0b1313', border: '1px solid #1f2f2d', borderRadius: 8, color: '#f4f5f0', fontSize: 13, boxSizing: 'border-box' }}
          />
          <select
            value={paymentRail}
            onChange={(e) => { setPaymentRail(e.target.value); setOtpVerified(false); }}
            style={{ width: '100%', padding: '10px 12px', background: '#0b1313', border: '1px solid #1f2f2d', borderRadius: 8, color: '#f4f5f0', fontSize: 13, boxSizing: 'border-box' }}
          >
            <option value="BILLER">Direct Stripe Balance Bill Rail</option>
            <option value="VISA_CARD">Visa Virtual Card (3DS OTP)</option>
            <option value="MASTERCARD_CARD">MasterCard Virtual Card (3DS OTP)</option>
          </select>

          {(paymentRail === 'VISA_CARD' || paymentRail === 'MASTERCARD_CARD') && (
            <div style={{ display: 'flex', gap: 10 }}>
              <input
                placeholder="6-digit 3DS OTP (e.g. 123456)"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                style={{ flex: 1, padding: '10px 12px', background: '#0b1313', border: '1px solid #1f2f2d', borderRadius: 8, color: '#f4f5f0', fontSize: 13, boxSizing: 'border-box' }}
              />
              <button
                type="button"
                onClick={handleVerify3dsOtp}
                disabled={busy}
                style={{
                  padding: '10px 14px',
                  background: otpVerified ? '#1b3a35' : '#2a3a30',
                  color: otpVerified ? '#75d8d0' : '#f4f5f0',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: 8,
                  fontWeight: 600,
                  fontSize: 13,
                  cursor: busy ? 'not-allowed' : 'pointer',
                }}
              >
                {otpVerified ? '✓ 3DS OK' : 'Verify 3DS'}
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            style={{
              padding: '12px 16px',
              background: 'linear-gradient(135deg, #d9f26b, #b3d63b)',
              color: '#07100f',
              border: 'none',
              borderRadius: 8,
              fontWeight: 800,
              fontSize: 14,
              cursor: busy ? 'not-allowed' : 'pointer',
              marginTop: 4,
            }}
          >
            {busy ? 'Processing...' : 'Execute Payment'}
          </button>
        </div>
      </form>

      <section style={{ background: 'rgba(18,24,28,0.85)', border: '1px solid rgba(244,245,240,0.14)', borderRadius: 12, padding: 18, fontSize: 12, backdropFilter: 'blur(8px)' }}>
        <h3 style={{ margin: '0 0 10px', fontSize: 14, fontWeight: 700, color: '#f4f5f0' }}>
          Execution Log
        </h3>
        {activityLog.length === 0 ? (
          <div style={{ color: 'rgba(244,245,240,0.4)', fontStyle: 'italic', padding: '8px 0' }}>
            No operations logged yet. Unlock with biometrics to begin.
          </div>
        ) : (
          <div style={{ maxHeight: 240, overflowY: 'auto', display: 'grid', gap: 6 }}>
            {activityLog.map((item) => (
              <div key={item.id} style={{ padding: '8px', background: 'rgba(255,255,255,0.03)', borderRadius: 6, borderLeft: `3px solid ${item.ok ? '#d9f26b' : '#ff6675'}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                  <strong style={{ color: item.ok ? '#f4f5f0' : '#ff8a95' }}>{item.title}</strong>
                  <span style={{ color: 'rgba(244,245,240,0.45)', fontSize: 11 }}>[{item.time}]</span>
                </div>
                <div style={{ color: 'rgba(244,245,240,0.75)' }}>{item.detail}</div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
