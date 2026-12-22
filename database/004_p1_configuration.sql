
BEGIN;

CREATE TABLE IF NOT EXISTS p1_campaign_settings (
    id BIGSERIAL PRIMARY KEY,
    campaign_id BIGINT NOT NULL UNIQUE
        REFERENCES campaigns(id) ON DELETE CASCADE,

    prompt_text TEXT NOT NULL,
    language VARCHAR(10) NOT NULL DEFAULT 'fr',
    repeat_prompt BOOLEAN NOT NULL DEFAULT TRUE,
    max_prompt_repeats INTEGER NOT NULL DEFAULT 2
        CHECK (max_prompt_repeats BETWEEN 0 AND 5),

    action_on_press_one VARCHAR(30) NOT NULL DEFAULT 'transfer'
        CHECK (action_on_press_one IN ('transfer', 'webhook', 'record_interest')),

    transfer_number VARCHAR(30),
    webhook_url TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS p1_responses (
    id BIGSERIAL PRIMARY KEY,
    campaign_id BIGINT NOT NULL
        REFERENCES campaigns(id) ON DELETE CASCADE,
    call_id BIGINT
        REFERENCES campaign_calls(id) ON DELETE SET NULL,

    response VARCHAR(20) NOT NULL
        CHECK (response IN ('pressed_one', 'no_input', 'invalid_input')),

    digit VARCHAR(5),
    received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_p1_responses_campaign
ON p1_responses(campaign_id, received_at DESC);

CREATE TABLE IF NOT EXISTS p1_transfers (
    id BIGSERIAL PRIMARY KEY,
    campaign_id BIGINT NOT NULL
        REFERENCES campaigns(id) ON DELETE CASCADE,
    call_id BIGINT
        REFERENCES campaign_calls(id) ON DELETE SET NULL,

    destination_number VARCHAR(30) NOT NULL,

    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'initiated', 'completed', 'failed')),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_p1_transfers_campaign
ON p1_transfers(campaign_id, status);

CREATE TABLE IF NOT EXISTS schema_migrations (
    version VARCHAR(100) PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO schema_migrations(version)
VALUES ('004_p1_configuration')
ON CONFLICT (version) DO NOTHING;

COMMIT;
