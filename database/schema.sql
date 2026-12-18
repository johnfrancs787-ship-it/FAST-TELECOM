
CREATE TABLE users (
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

CREATE TABLE wallets (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
    wallet_type VARCHAR(20) NOT NULL
        CHECK (wallet_type IN ('main', 'sms', 'phone')),
    balance NUMERIC(18, 8) NOT NULL DEFAULT 0
        CHECK (balance >= 0),
    UNIQUE(user_id, wallet_type)
);

CREATE TABLE transactions (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT REFERENCES users(id),
    wallet_id BIGINT REFERENCES wallets(id),
    amount NUMERIC(18, 8) NOT NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'EUR',
    type VARCHAR(20) NOT NULL
        CHECK (type IN ('deposit', 'debit', 'refund', 'adjustment')),
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'confirmed', 'failed', 'cancelled')),
    provider_reference VARCHAR(255) UNIQUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE licenses (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT REFERENCES users(id),
    license_type VARCHAR(30) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'inactive',
    starts_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE support_tickets (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT REFERENCES users(id),
    subject VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'open',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE audit_logs (
    id BIGSERIAL PRIMARY KEY,
    admin_user_id BIGINT REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    target_user_id BIGINT REFERENCES users(id),
    details JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_transactions_user
ON transactions(user_id, created_at DESC);

CREATE INDEX idx_licenses_user
ON licenses(user_id);

CREATE INDEX idx_tickets_status
ON support_tickets(status);
