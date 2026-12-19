
CREATE TABLE IF NOT EXISTS sip_accounts (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,

    provider_name VARCHAR(100) NOT NULL,
    host VARCHAR(255) NOT NULL,
    port INTEGER NOT NULL DEFAULT 5060,
    protocol VARCHAR(10) NOT NULL DEFAULT 'UDP'
        CHECK (protocol IN ('UDP', 'TCP', 'TLS')),

    username VARCHAR(255) NOT NULL,

    password_ciphertext TEXT NOT NULL,
    password_iv VARCHAR(64) NOT NULL,
    password_auth_tag VARCHAR(64) NOT NULL,

    status VARCHAR(20) NOT NULL DEFAULT 'configured'
        CHECK (status IN ('configured', 'active', 'inactive', 'error')),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sip_accounts_user
ON sip_accounts(user_id);
