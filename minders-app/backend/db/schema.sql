-- Minders · esquema do banco (PostgreSQL)
-- Compatível com PGlite (desenvolvimento local) e Postgres/Supabase (produção).
-- Aplicado automaticamente na subida da API (DatabaseService.runMigrations).

CREATE TABLE IF NOT EXISTS users (
  id              TEXT PRIMARY KEY,
  email           TEXT NOT NULL UNIQUE,
  name            TEXT NOT NULL,
  password_hash   TEXT NOT NULL,
  plan            TEXT NOT NULL DEFAULT 'free',      -- free | premium
  plan_expires_at TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  revoked_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_refresh_user ON refresh_tokens(user_id);

CREATE TABLE IF NOT EXISTS media_files (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  original_name TEXT NOT NULL,
  storage_key   TEXT NOT NULL,
  mime_type     TEXT NOT NULL,
  size_bytes    BIGINT NOT NULL,
  sha256        TEXT NOT NULL,
  source_url    TEXT,
  purged_at     TIMESTAMPTZ,                          -- retenção: arquivo apagado do storage
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_media_user ON media_files(user_id);
CREATE INDEX IF NOT EXISTS idx_media_created ON media_files(created_at);

CREATE TABLE IF NOT EXISTS verifications (
  id             TEXT PRIMARY KEY,
  user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  media_file_id  TEXT REFERENCES media_files(id) ON DELETE SET NULL,
  title          TEXT NOT NULL,
  kind           TEXT NOT NULL,                       -- video | audio
  status         TEXT NOT NULL DEFAULT 'queued',      -- queued | processing | done | failed
  verdict        TEXT,                                -- AUTHENTIC | INCONCLUSIVE | SYNTHETIC_DETECTED
  score          INTEGER,                             -- 0..100 = probabilidade de manipulação
  confidence     INTEGER,                             -- 0..100 = confiança da própria análise
  engine         TEXT,                                -- baseline | hive | sensity
  engine_version TEXT,
  summary        TEXT,                                -- explicação curta, linguagem simples
  risk_label     TEXT,                                -- ex.: "Golpe bancário"
  risk_text      TEXT,
  signals        TEXT,                                -- JSON: laudo técnico (Premium)
  error          TEXT,
  duration_ms    INTEGER,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at    TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_verif_user_created ON verifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_verif_status ON verifications(status);

CREATE TABLE IF NOT EXISTS subscriptions (
  id                    TEXT PRIMARY KEY,
  user_id               TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider              TEXT NOT NULL,                -- mercadopago | stripe
  provider_reference    TEXT,
  status                TEXT NOT NULL,                -- trialing | active | canceled | past_due
  current_period_end    TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_sub_user ON subscriptions(user_id);
