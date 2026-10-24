DO $roles$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gdf_withdrawal_api') THEN
        EXECUTE 'CREATE ROLE gdf_withdrawal_api NOLOGIN';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gdf_fantasy_api') THEN
        EXECUTE 'CREATE ROLE gdf_fantasy_api NOLOGIN';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gdf_cashcore_worker') THEN
        EXECUTE 'CREATE ROLE gdf_cashcore_worker NOLOGIN';
    END IF;
END
$roles$;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO gdf_fantasy_api;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO gdf_fantasy_api;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO gdf_fantasy_api;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
    GRANT USAGE, SELECT ON SEQUENCES TO gdf_fantasy_api;

REVOKE ALL ON TABLE withdrawal_requests FROM PUBLIC;
REVOKE ALL ON TABLE withdrawal_requests FROM gdf_fantasy_api;
REVOKE ALL ON TABLE withdrawal_requests FROM gdf_withdrawal_api;
REVOKE ALL ON TABLE withdrawal_requests FROM gdf_cashcore_worker;

GRANT SELECT (
    id,
    user_id,
    destination_address,
    usdt_amount_units,
    status,
    tx_hash,
    confirmation_count,
    last_error_code
) ON TABLE withdrawal_requests TO gdf_withdrawal_api;

GRANT INSERT (
    id,
    user_id,
    idempotency_key,
    destination_address,
    usdt_amount_units,
    status,
    balance_reservation_id,
    balance_reserved_at,
    approved_by,
    approved_at
) ON TABLE withdrawal_requests TO gdf_withdrawal_api;

GRANT UPDATE (
    status,
    approved_by,
    approved_at,
    last_error_code,
    updated_at
) ON TABLE withdrawal_requests TO gdf_withdrawal_api;

GRANT SELECT (
    id,
    user_id,
    destination_address,
    usdt_amount_units,
    status,
    balance_reservation_id,
    balance_reserved_at,
    approved_by,
    approved_at,
    tx_nonce,
    raw_signed_tx,
    tx_hash,
    block_number,
    confirmation_count,
    created_at,
    updated_at,
    broadcast_at,
    finalized_at,
    last_error_code,
    lease_owner,
    lease_until
) ON TABLE withdrawal_requests TO gdf_cashcore_worker;

GRANT UPDATE (
    status,
    tx_nonce,
    raw_signed_tx,
    tx_hash,
    block_number,
    confirmation_count,
    updated_at,
    broadcast_at,
    finalized_at,
    last_error_code,
    lease_owner,
    lease_until
) ON TABLE withdrawal_requests TO gdf_cashcore_worker;
