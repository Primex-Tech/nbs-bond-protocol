CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS indexer_cursors (
  contract_address TEXT PRIMARY KEY,
  last_ledger BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS indexed_events (
  id TEXT PRIMARY KEY,
  contract_address TEXT NOT NULL,
  topic TEXT NOT NULL,
  ledger BIGINT NOT NULL,
  tx_hash TEXT,
  payload JSONB NOT NULL,
  ledger_closed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_indexed_events_contract_ledger
  ON indexed_events (contract_address, ledger DESC);

CREATE TABLE IF NOT EXISTS indexed_orders (
  id BIGINT PRIMARY KEY,
  seller TEXT NOT NULL,
  bond_id BIGINT NOT NULL,
  amount BIGINT NOT NULL,
  price_per_token BIGINT NOT NULL,
  quote_asset TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_indexed_orders_bond_status
  ON indexed_orders (bond_id, status);

CREATE TABLE IF NOT EXISTS indexed_retirements (
  id BIGINT PRIMARY KEY,
  holder TEXT NOT NULL,
  bond_id BIGINT NOT NULL,
  amount BIGINT NOT NULL,
  credit_type TEXT NOT NULL,
  certificate_hash TEXT NOT NULL,
  retired_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS indexed_proposals (
  id BIGINT PRIMARY KEY,
  proposer TEXT NOT NULL,
  target TEXT NOT NULL,
  method TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
