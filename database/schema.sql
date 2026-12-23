
-- =====================================================
-- FST-CALL DATABASE SCHEMA
-- PostgreSQL
-- Safe creation: does not delete existing tables/data
-- =====================================================

-- USERS
CREATE TABLE IF NOT EXISTS users (
    id BIGSERIAL PRIMARY KEY,
    telegram_id BIGINT UNIQUE NOT NULL,
    username VARCHAR(100),
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    role VARCHAR(20) NOT NULL DEFAULT 'client'
        CHECK (role IN ('client', 'support', 'admin', 'superadmin')),
    language VARCHAR(5) NOT NULL DEFAULT 'fr',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- WALLETS
CREATE TABLE IF NOT EXISTS wallets (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
    wallet_type VARCHAR(20) NOT NULL
        CHECK (wallet_type IN ('main', 'sms', 'phone')),
    balance NUMERIC(18,8) NOT NULL DEFAULT 0
        CHECK (balance >= 0),
    UNIQUE(user_id, wallet_type)
);

-- TRANSACTIONS
CREATE TABLE IF NOT EXISTS transactions (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT REFERENCES users(id),
    wallet_id BIGINT REFERENCES wallets(id),
    amount NUMERIC(18,8) NOT NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'EUR',
    type VARCHAR(20) NOT NULL
        CHECK (type IN ('deposit', 'debit', 'refund', 'adjustment')),
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'confirmed', 'failed', 'cancelled')),
    provider_reference VARCHAR(255) UNIQUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- LICENSES
CREATE TABLE IF NOT EXISTS licenses (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT REFERENCES users(id),
    license_type VARCHAR(30) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'inactive',
    starts_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- SUPPORT TICKETS
CREATE TABLE IF NOT EXISTS support_tickets (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT REFERENCES users(id),
    subject VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'open',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- AUDIT LOGS
CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGSERIAL PRIMARY KEY,
    admin_user_id BIGINT REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    target_user_id BIGINT REFERENCES users(id),
    details JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- SIP ACCOUNTS
-- =====================================================

CREATE TABLE IF NOT EXISTS sip_accounts (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider_name VARCHAR(100) NOT NULL,
    host VARCHAR(255) NOT NULL,
    port INTEGER NOT NULL DEFAULT 5060,
    protocol VARCHAR(10) NOT NULL DEFAULT 'UDP',
    username VARCHAR(255) NOT NULL,
    password_ciphertext TEXT NOT NULL,
    password_iv VARCHAR(64) NOT NULL,
    password_auth_tag VARCHAR(64) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'configured',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE sip_accounts
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- =====================================================
-- CLIENT CONTACTS
-- Contacts must have granted consent before campaign use.
-- =====================================================

CREATE TABLE IF NOT EXISTS client_contacts (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(150),
    phone_number VARCHAR(20) NOT NULL,
    consent_status VARCHAR(20) NOT NULL DEFAULT 'pending',
    consent_source VARCHAR(255),
    consent_at TIMESTAMPTZ,
    is_suppressed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- CAMPAIGNS
-- =====================================================

CREATE TABLE IF NOT EXISTS campaigns (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    sip_account_id BIGINT REFERENCES sip_accounts(id) ON DELETE SET NULL,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    campaign_type VARCHAR(20) NOT NULL DEFAULT 'standard',
    status VARCHAR(30) NOT NULL DEFAULT 'draft',
    total_contacts INTEGER NOT NULL DEFAULT 0,
    total_calls INTEGER NOT NULL DEFAULT 0,
    answered_calls INTEGER NOT NULL DEFAULT 0,
    failed_calls INTEGER NOT NULL DEFAULT 0,
    pressed_one_calls INTEGER NOT NULL DEFAULT 0,
    max_concurrent_calls INTEGER NOT NULL DEFAULT 1,
    scheduled_at TIMESTAMPTZ,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- CAMPAIGN RECIPIENTS
CREATE TABLE IF NOT EXISTS campaign_recipients (
    id BIGSERIAL PRIMARY KEY,
    campaign_id BIGINT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    contact_id BIGINT NOT NULL REFERENCES client_contacts(id) ON DELETE CASCADE,
    phone_number VARCHAR(20) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'pending',
    attempts INTEGER NOT NULL DEFAULT 0,
    last_attempt_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(campaign_id, contact_id)
);

-- CAMPAIGN CALLS
CREATE TABLE IF NOT EXISTS campaign_calls (
    id BIGSERIAL PRIMARY KEY,
    campaign_id BIGINT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    phone_number VARCHAR(20) NOT NULL,
    caller_id VARCHAR(30),
    status VARCHAR(30) NOT NULL DEFAULT 'pending',
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    press_one BOOLEAN NOT NULL DEFAULT FALSE,
    press_one_at TIMESTAMPTZ,
    error_code VARCHAR(100),
    error_message TEXT,
    started_at TIMESTAMPTZ,
    answered_at TIMESTAMPTZ,
    ended_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- CAMPAIGN EVENTS
CREATE TABLE IF NOT EXISTS campaign_events (
    id BIGSERIAL PRIMARY KEY,
    campaign_id BIGINT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    event_type VARCHAR(100) NOT NULL,
    event_data JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- P1 CAMPAIGN SETTINGS
-- =====================================================

CREATE TABLE IF NOT EXISTS p1_campaign_settings (
    campaign_id BIGINT PRIMARY KEY REFERENCES campaigns(id) ON DELETE CASCADE,
    prompt_text TEXT NOT NULL,
    language VARCHAR(5) NOT NULL DEFAULT 'fr',
    repeat_prompt BOOLEAN NOT NULL DEFAULT TRUE,
    max_prompt_repeats INTEGER NOT NULL DEFAULT 2,
    action_on_press_one VARCHAR(30) NOT NULL DEFAULT 'record_interest',
    transfer_number VARCHAR(20),
    webhook_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- P1 RESPONSES
CREATE TABLE IF NOT EXISTS p1_responses (
    id BIGSERIAL PRIMARY KEY,
    campaign_id BIGINT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    call_id BIGINT REFERENCES campaign_calls(id) ON DELETE SET NULL,
    response VARCHAR(30) NOT NULL,
    digit VARCHAR(10),
    received_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- DID NUMBERS
-- =====================================================

CREATE TABLE IF NOT EXISTS did_numbers (
    id BIGSERIAL PRIMARY KEY,
    phone_number VARCHAR(30) NOT NULL UNIQUE,
    country_code CHAR(2) NOT NULL,
    country_name VARCHAR(100) NOT NULL,
    number_type VARCHAR(20) NOT NULL,
    capabilities JSONB NOT NULL DEFAULT '[]',
    monthly_price NUMERIC(18,8) NOT NULL DEFAULT 0,
    setup_price NUMERIC(18,8) NOT NULL DEFAULT 0,
    currency VARCHAR(10) NOT NULL DEFAULT 'EUR',
    status VARCHAR(30) NOT NULL DEFAULT 'available',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- DID ORDERS
CREATE TABLE IF NOT EXISTS did_orders (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id),
    did_number_id BIGINT NOT NULL REFERENCES did_numbers(id),
    status VARCHAR(30) NOT NULL DEFAULT 'pending',
    monthly_price NUMERIC(18,8) NOT NULL,
    setup_price NUMERIC(18,8) NOT NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'EUR',
    provider_order_id VARCHAR(255),
    rejection_reason TEXT,
    ordered_at TIMESTAMPTZ DEFAULT NOW(),
    activated_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- DID ASSIGNMENTS
CREATE TABLE IF NOT EXISTS did_assignments (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id),
    did_number_id BIGINT NOT NULL REFERENCES did_numbers(id),
    did_order_id BIGINT NOT NULL REFERENCES did_orders(id),
    status VARCHAR(30) NOT NULL DEFAULT 'active',
    assigned_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ,
    released_at TIMESTAMPTZ
);

-- =====================================================
-- INDEXES
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_transactions_user
ON transactions(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_licenses_user
ON licenses(user_id);

CREATE INDEX IF NOT EXISTS idx_tickets_status
ON support_tickets(status);

CREATE INDEX IF NOT EXISTS idx_sip_accounts_user
ON sip_accounts(user_id);

CREATE INDEX IF NOT EXISTS idx_contacts_user
ON client_contacts(user_id);

CREATE INDEX IF NOT EXISTS idx_campaigns_user
ON campaigns(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_campaign_recipients_campaign
ON campaign_recipients(campaign_id);

CREATE INDEX IF NOT EXISTS idx_campaign_calls_campaign
ON campaign_calls(campaign_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_campaign_events_campaign
ON campaign_events(campaign_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_p1_responses_campaign
ON p1_responses(campaign_id, received_at DESC);

CREATE INDEX IF NOT EXISTS idx_did_numbers_available
ON did_numbers(status, country_code);

CREATE INDEX IF NOT EXISTS idx_did_orders_user
ON did_orders(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_did_assignments_user
ON did_assignments(user_id, assigned_at DESC);


-- =====================================================
-- FST-CALL : CLI PERSONNELS ET DID CLIENTS
-- Ajout sécurisé : ne supprime aucune donnée existante
-- =====================================================

-- Numéros personnels déclarés par les clients
CREATE TABLE IF NOT EXISTS client_cli_numbers (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    phone_number VARCHAR(30) NOT NULL,
    country VARCHAR(100),
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'verified', 'rejected')),
    verification_method VARCHAR(50),
    verified_at TIMESTAMPTZ,
    rejection_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, phone_number)
);

CREATE INDEX IF NOT EXISTS idx_client_cli_user
ON client_cli_numbers(user_id);

CREATE INDEX IF NOT EXISTS idx_client_cli_status
ON client_cli_numbers(status);


-- DID achetés ou attribués aux clients
CREATE TABLE IF NOT EXISTS client_did_numbers (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    phone_number VARCHAR(30) NOT NULL UNIQUE,
    country VARCHAR(100),
    provider_name VARCHAR(150),
    provider_reference VARCHAR(255),
    purchase_price NUMERIC(12, 4),
    currency VARCHAR(10) DEFAULT 'USD',
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'active', 'suspended', 'released')),
    purchased_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_client_did_user
ON client_did_numbers(user_id);

CREATE INDEX IF NOT EXISTS idx_client_did_status
ON client_did_numbers(status);


-- =====================================================
-- FST-CALL - SIP PROVIDER CLI CAPABILITIES
-- =====================================================

ALTER TABLE sip_accounts
ADD COLUMN IF NOT EXISTS supports_custom_cli BOOLEAN
NOT NULL DEFAULT FALSE;

ALTER TABLE sip_accounts
ADD COLUMN IF NOT EXISTS provider_cli VARCHAR(30);

ALTER TABLE sip_accounts
ADD COLUMN IF NOT EXISTS cli_capability_checked BOOLEAN
NOT NULL DEFAULT FALSE;

ALTER TABLE sip_accounts
ADD COLUMN IF NOT EXISTS cli_capability_checked_at TIMESTAMPTZ;

COMMENT ON COLUMN sip_accounts.supports_custom_cli IS
'True only when the SIP provider confirms custom caller ID is allowed';

COMMENT ON COLUMN sip_accounts.provider_cli IS
'Authorized caller ID supplied by the SIP provider';
