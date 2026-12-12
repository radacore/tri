-- Laporan & draf balasan dari agent AI "BrandingPulse PM". Idempoten.
CREATE TABLE IF NOT EXISTS agent_reports (
    id          BIGSERIAL PRIMARY KEY,
    title       VARCHAR(200) NOT NULL,
    summary     TEXT NOT NULL,
    highlights  JSONB NOT NULL DEFAULT '[]'::jsonb,
    session_id  VARCHAR(120),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS agent_reports_created_idx ON agent_reports (created_at DESC);

CREATE TABLE IF NOT EXISTS agent_drafts (
    id          BIGSERIAL PRIMARY KEY,
    report_id   BIGINT NOT NULL REFERENCES agent_reports(id) ON DELETE CASCADE,
    order_id    UUID REFERENCES orders(id) ON DELETE SET NULL,
    to_email    VARCHAR(255),
    subject     VARCHAR(300) NOT NULL,
    body        TEXT NOT NULL,
    reason      TEXT,
    status      VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','used','dismissed')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS agent_drafts_report_idx ON agent_drafts (report_id);
