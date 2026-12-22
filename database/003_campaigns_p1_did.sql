
-- ============================================================
-- FST-CALL
-- FILE: database/003_campaigns_p1_did.sql
-- PURPOSE:
-- Campaign management, P1 campaigns, call tracking,
-- consent management and DID number management.
-- PostgreSQL
-- DEPENDENCIES:
-- schema.sql
-- 002_sip_accounts.sql
-- ============================================================

BEGIN;

-- ============================================================
-- 1. CLIENT CONTACTS AND CONSENT
-- ============================================================

CREATE TABLE IF NOT EXISTS client_contacts (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    phone_number VARCHAR(30) NOT NULL,
    display_name VARCHAR(150),
    consent_status VARCHAR(20) NOT NULL DEFAULT 'unknown'
        CHECK (consent_status IN ('unknown', 'granted', 'revoked')),
    consent_source TEXT,
    consented_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    is_suppressed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id, phone_number)
);

CREATE INDEX IF NOT EXISTS idx_contacts_user
ON client_contacts(user_id);

CREATE INDEX IF NOT EXISTS idx_contacts_consent
ON client_contacts(user_id, consent_status, is_suppressed);

-- ============================================================
-- 2. CAMPAIGNS
-- ============================================================

CREATE TABLE IF NOT EXISTS campaigns (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    sip_account_id BIGINT REFERENCES sip_accounts(id) ON DELETE SET NULL,

    name VARCHAR(150) NOT NULL,
    description TEXT,

    campaign_type VARCHAR(20) NOT NULL DEFAULT 'standard'
        CHECK (campaign_type IN ('standard', 'p1')),

    status VARCHAR(20) NOT NULL DEFAULT 'draft'
        CHECK (status IN (
            'draft', 'queued', 'running',
            'paused', 'completed', 'failed', 'cancelled'
        )),

    caller_id VARCHAR(30),
    max_concurrent_calls INTEGER NOT NULL DEFAULT 1
        CHECK (max_concurrent_calls BETWEEN 1 AND 100),

    total_contacts INTEGER NOT NULL DEFAULT 0,
    total_calls INTEGER NOT NULL DEFAULT 0,
    answered_calls INTEGER NOT NULL DEFAULT 0,
    failed_calls INTEGER NOT NULL DEFAULT 0,
    pressed_one_calls INTEGER NOT NULL DEFAULT 0,

    scheduled_at TIMESTAMPTZ,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_campaigns_user
ON campaigns(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_campaigns_status
ON campaigns(status);

CREATE INDEX IF NOT EXISTS idx_campaigns_type
ON campaigns(campaign_type);

-- ============================================================
-- 3. CAMPAIGN RECIPIENTS
-- Only contacts with documented consent may be launched.
-- ============================================================

CREATE TABLE IF NOT EXISTS campaign_recipients (
    id BIGSERIAL PRIMARY KEY,
    campaign_id BIGINT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    contact_id BIGINT NOT NULL REFERENCES client_contacts(id) ON DELETE RESTRICT,

    phone_number VARCHAR(30) NOT NULL,

    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN (
            'pending', 'queued', 'calling',
            'answered', 'failed', 'completed',
            'cancelled', 'suppressed'
        )),

    attempts INTEGER NOT NULL DEFAULT 0,
    last_attempt_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE(campaign_id, contact_id)
);

CREATE INDEX IF NOT EXISTS idx_campaign_recipients_campaign
ON campaign_recipients(campaign_id, status);

CREATE INDEX IF NOT EXISTS idx_campaign_recipients_contact
ON campaign_recipients(contact_id);

-- ============================================================
-- 4. CALL RECORDS
-- ============================================================

CREATE TABLE IF NOT EXISTS campaign_calls (
    id BIGSERIAL PRIMARY KEY,

    campaign_id BIGINT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    recipient_id BIGINT REFERENCES campaign_recipients(id) ON DELETE SET NULL,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    sip_account_id BIGINT REFERENCES sip_accounts(id) ON DELETE SET NULL,

    phone_number VARCHAR(30) NOT NULL,
    caller_id VARCHAR(30),

    provider_call_id VARCHAR(255),

    status VARCHAR(25) NOT NULL DEFAULT 'queued'
        CHECK (status IN (
            'queued', 'initiated', 'ringing',
            'answered', 'busy', 'no_answer',
            'failed', 'completed', 'cancelled'
        )),

    duration_seconds INTEGER NOT NULL DEFAULT 0,
    press_one BOOLEAN NOT NULL DEFAULT FALSE,
    press_one_at TIMESTAMPTZ,

    error_code VARCHAR(100),
    error_message TEXT,

    started_at TIMESTAMPTZ,
    answered_at TIMESTAMPTZ,
    ended_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_campaign_calls_campaign
ON campaign_calls(campaign_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_campaign_calls_user
ON campaign_calls(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_campaign_calls_status
ON campaign_calls(status);

CREATE INDEX IF NOT EXISTS idx_campaign_calls_provider
ON campaign_calls(provider_call_id);

-- ============================================================
-- 5. CAMPAIGN EVENTS / LIVE HISTORY
-- ============================================================

CREATE TABLE IF NOT EXISTS campaign_events (
    id BIGSERIAL PRIMARY KEY,
    campaign_id BIGINT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    call_id BIGINT REFERENCES campaign_calls(id) ON DELETE SET NULL,

    event_type VARCHAR(60) NOT NULL,
    event_data JSONB NOT NULL DEFAULT '{}'::JSONB,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_campaign_events_campaign
ON campaign_events(campaign_id, created_at DESC);

-- ============================================================
-- 6. DID NUMBER CATALOG
-- ============================================================

CREATE TABLE IF NOT EXISTS did_numbers (
    id BIGSERIAL PRIMARY KEY,

    provider_name VARCHAR(100) NOT NULL,
    provider_number_id VARCHAR(255),

    phone_number VARCHAR(30) NOT NULL UNIQUE,
    country_code CHAR(2) NOT NULL,
    country_name VARCHAR(100),

    number_type VARCHAR(30) NOT NULL DEFAULT 'local'
        CHECK (number_type IN ('local', 'mobile', 'toll_free', 'national')),

    capabilities JSONB NOT NULL DEFAULT
        '{"voice": true}'::JSONB,

    monthly_price NUMERIC(18, 8) NOT NULL DEFAULT 0
        CHECK (monthly_price >= 0),

    setup_price NUMERIC(18, 8) NOT NULL DEFAULT 0
        CHECK (setup_price >= 0),

    currency VARCHAR(10) NOT NULL DEFAULT 'EUR',

    status VARCHAR(20) NOT NULL DEFAULT 'available'
        CHECK (status IN (
            'available', 'reserved',
            'assigned', 'unavailable'
        )),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_did_numbers_country
ON did_numbers(country_code, status);

CREATE INDEX IF NOT EXISTS idx_did_numbers_status
ON did_numbers(status);

-- ============================================================
-- 7. DID ORDERS
-- ============================================================

CREATE TABLE IF NOT EXISTS did_orders (
    id BIGSERIAL PRIMARY KEY,

    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    did_number_id BIGINT NOT NULL REFERENCES did_numbers(id) ON DELETE RESTRICT,

    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN (
            'pending', 'processing',
            'active', 'rejected', 'cancelled', 'failed'
        )),

    monthly_price NUMERIC(18, 8) NOT NULL DEFAULT 0,
    setup_price NUMERIC(18, 8) NOT NULL DEFAULT 0,
    currency VARCHAR(10) NOT NULL DEFAULT 'EUR',

    provider_order_id VARCHAR(255),
    rejection_reason TEXT,

    ordered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    activated_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_did_orders_user
ON did_orders(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_did_orders_status
ON did_orders(status);

-- ============================================================
-- 8. DID ASSIGNMENTS
-- ============================================================

CREATE TABLE IF NOT EXISTS did_assignments (
    id BIGSERIAL PRIMARY KEY,

    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    did_number_id BIGINT NOT NULL REFERENCES did_numbers(id) ON DELETE RESTRICT,
    did_order_id BIGINT REFERENCES did_orders(id) ON DELETE SET NULL,

    status VARCHAR(20) NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'suspended', 'cancelled')),

    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ,
    released_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_did_assignments_user
ON did_assignments(user_id, status);

CREATE UNIQUE INDEX IF NOT EXISTS idx_did_active_assignment
ON did_assignments(did_number_id)
WHERE status = 'active';

-- ============================================================
-- 9. MIGRATION TRACKING
-- ============================================================

CREATE TABLE IF NOT EXISTS schema_migrations (
    version VARCHAR(100) PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO schema_migrations(version)
VALUES ('003_campaigns_p1_did')
ON CONFLICT (version) DO NOTHING;

COMMIT;

-- ============================================================
-- END OF MIGRATION
-- ============================================================
