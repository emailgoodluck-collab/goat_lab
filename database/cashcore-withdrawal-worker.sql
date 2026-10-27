CREATE TABLE IF NOT EXISTS withdrawal_requests (
    id text PRIMARY KEY,
    user_id text NOT NULL,
    idempotency_key text NOT NULL,
    destination_address text NOT NULL,
    usdt_amount_units numeric(78, 0) NOT NULL CHECK (
        usdt_amount_units > 0
        AND usdt_amount_units <= 115792089237316195423570985008687907853269984665640564039457584007913129639935
    ),
    status text NOT NULL CHECK (
        status IN (
            'pending_approval',
            'approved',
            'signing',
            'broadcast',
            'confirming',
            'paid',
            'rejected',
            'failed',
            'manual_review'
        )
    ),
    balance_reservation_id text UNIQUE,
    balance_reserved_at timestamptz,
    approved_by text,
    approved_at timestamptz,
    tx_nonce numeric(20, 0),
    raw_signed_tx bytea,
    tx_hash text UNIQUE,
    block_number numeric(20, 0),
    confirmation_count integer NOT NULL DEFAULT 0 CHECK (confirmation_count >= 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    broadcast_at timestamptz,
    finalized_at timestamptz,
    last_error_code text,
    lease_owner text,
    lease_until timestamptz,
    CONSTRAINT withdrawal_requests_idempotency_key_unique
        UNIQUE (user_id, idempotency_key),
    CONSTRAINT withdrawal_requests_idempotency_key_nonempty
        CHECK (length(btrim(idempotency_key)) > 0),
    CONSTRAINT withdrawal_requests_destination_address_format
        CHECK (destination_address ~* '^0x[0-9a-f]{40}$'),
    CONSTRAINT withdrawal_requests_approval_required
        CHECK (
            status NOT IN ('approved', 'signing', 'broadcast', 'confirming', 'paid')
            OR (approved_by IS NOT NULL AND length(btrim(approved_by)) > 0 AND approved_at IS NOT NULL)
        ),
    CONSTRAINT withdrawal_requests_reservation_required
        CHECK (
            status NOT IN ('pending_approval', 'approved', 'signing', 'broadcast', 'confirming', 'paid', 'manual_review')
            OR (
                balance_reservation_id IS NOT NULL
                AND length(btrim(balance_reservation_id)) > 0
                AND balance_reserved_at IS NOT NULL
            )
        ),
    CONSTRAINT withdrawal_requests_signed_fields_together
        CHECK (
            (raw_signed_tx IS NULL AND tx_hash IS NULL AND tx_nonce IS NULL)
            OR (raw_signed_tx IS NOT NULL AND tx_hash IS NOT NULL AND tx_nonce IS NOT NULL)
        )
);

CREATE INDEX IF NOT EXISTS withdrawal_requests_dispatch_idx
    ON withdrawal_requests (created_at)
    WHERE status IN ('approved', 'signing', 'broadcast', 'confirming');
