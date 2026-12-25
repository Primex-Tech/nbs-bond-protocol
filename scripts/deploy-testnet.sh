#!/usr/bin/env bash
set -euo pipefail

# ── Source environment ──────────────────────────────────────────
ENV_FILE="${ENV_FILE:-api/.env}"
if [ -f "$ENV_FILE" ]; then
  echo "Sourcing ${ENV_FILE}"
  set -a
  source "$ENV_FILE"
  set +a
fi

# ── Configuration ───────────────────────────────────────────────
NETWORK=testnet
ADMIN_ADDRESS="${STELLAR_PUBLIC_KEY:?STELLAR_PUBLIC_KEY not set}"
SOURCE_ACCOUNT="${SOROBAN_SOURCE_ACCOUNT:-${ADMIN_ADDRESS}}"
CONTRACTS=(
  "shared"
  "project-registry"
  "bond-issuer"
  "oracle-consumer"
  "coupon-engine"
  "dex-router"
  "credit-retirement"
  "governance"
)

# Keep these mappings compatible with the Bash 3.2 version shipped by macOS.
package_for_contract() {
  case "$1" in
    shared) echo "nbbs-shared" ;;
    project-registry) echo "nbbs-project-registry" ;;
    bond-issuer) echo "nbbs-bond-issuer" ;;
    oracle-consumer) echo "nbbs-oracle-consumer" ;;
    coupon-engine) echo "nbbs-coupon-engine" ;;
    dex-router) echo "nbbs-dex-router" ;;
    credit-retirement) echo "nbbs-credit-retirement" ;;
    governance) echo "nbbs-governance" ;;
    *) return 1 ;;
  esac
}

env_key_for_contract() {
  case "$1" in
    project-registry) echo "PROJECT_REGISTRY_ADDRESS" ;;
    bond-issuer) echo "BOND_ISSUER_ADDRESS" ;;
    oracle-consumer) echo "ORACLE_CONSUMER_ADDRESS" ;;
    coupon-engine) echo "COUPON_ENGINE_ADDRESS" ;;
    dex-router) echo "DEX_ROUTER_ADDRESS" ;;
    credit-retirement) echo "CREDIT_RETIREMENT_ADDRESS" ;;
    governance) echo "GOVERNANCE_ADDRESS" ;;
    *) return 1 ;;
  esac
}

# Read a value back from the env file as deployment progresses.
get_env_value() {
  awk -F= -v key="$1" '$1 == key { print substr($0, index($0, "=") + 1); exit }' \
    "$ENV_FILE" 2>/dev/null
}

# Replace an existing address or append it without changing any other setting.
update_env_address() {
  local key="$1"
  local value="$2"

  if grep -Eq "^[[:space:]]*#?[[:space:]]*${key}=" "$ENV_FILE" 2>/dev/null; then
    ENV_KEY="$key" ENV_VALUE="$value" perl -i -pe \
      's/^\s*#?\s*\Q$ENV{ENV_KEY}\E=.*/$ENV{ENV_KEY}=$ENV{ENV_VALUE}/' \
      "$ENV_FILE"
  else
    printf '%s=%s\n' "$key" "$value" >> "$ENV_FILE"
  fi
}

command -v perl >/dev/null 2>&1 || {
  echo "perl is required to update ${ENV_FILE} portably" >&2
  exit 1
}
mkdir -p "$(dirname "$ENV_FILE")"

echo "Deploying contracts to ${NETWORK} as admin ${ADMIN_ADDRESS}"
echo ""

for contract in "${CONTRACTS[@]}"; do
  pkg="$(package_for_contract "$contract")"
  wasm_name="${contract//-/_}"
  wasm="contracts/target/wasm32v1-none/release/nbbs_${wasm_name}.wasm"

  echo "── ${contract} ──"

  # Skip shared — it's a library, not deployable
  if [ "$contract" = "shared" ]; then
    echo "  ↪ Building shared library..."
    (cd contracts && cargo build --release --package "$pkg")
    echo "  ✓ Done (library only, no deployment)"
    echo ""
    continue
  fi

  echo "  Building..."
  (cd contracts && soroban contract build --package "$pkg")
  if [ ! -f "$wasm" ]; then
    wasm="contracts/target/wasm32-unknown-unknown/release/nbbs_${wasm_name}.wasm"
  fi

  constructor_args=(--admin "$ADMIN_ADDRESS")
  case "$contract" in
    coupon-engine)
      constructor_args+=(
        --bond_issuer_address "$(get_env_value BOND_ISSUER_ADDRESS)"
        --oracle_consumer_address "$(get_env_value ORACLE_CONSUMER_ADDRESS)"
        --project_registry_address "$(get_env_value PROJECT_REGISTRY_ADDRESS)"
      )
      ;;
    dex-router|credit-retirement)
      constructor_args+=(
        --bond_issuer_address "$(get_env_value BOND_ISSUER_ADDRESS)"
        --coupon_engine_address "$(get_env_value COUPON_ENGINE_ADDRESS)"
      )
      ;;
    governance)
      GOV_SIGNERS="${GOVERNANCE_SIGNERS:-[\"${ADMIN_ADDRESS}\"]}"
      GOV_THRESHOLD="${GOVERNANCE_THRESHOLD:-1}"
      GOV_TIMELOCK="${GOVERNANCE_TIMELOCK_SECONDS:-86400}"
      constructor_args=(
        --signers "$GOV_SIGNERS"
        --threshold "$GOV_THRESHOLD"
        --timelock_seconds "$GOV_TIMELOCK"
        --allowed_calls "[]"
      )
      ;;
  esac

  echo "  Deploying & initializing..."
  address=$(soroban contract deploy \
    --wasm "$wasm" \
    --source-account "$SOURCE_ACCOUNT" \
    --network "$NETWORK" \
    -- "${constructor_args[@]}")

  echo "  Address: ${address}"

  # Persist only after deployment and initialization both succeed.
  env_key="$(env_key_for_contract "$contract")"
  update_env_address "$env_key" "$address"

  echo "  ✓ ${contract} → ${env_key}=${address}"
  echo ""
done

# Wire cross-contract references before any admin nonce is consumed elsewhere.
PROJECT_REGISTRY_ADDRESS="$(get_env_value PROJECT_REGISTRY_ADDRESS)"
ORACLE_CONSUMER_ADDRESS="$(get_env_value ORACLE_CONSUMER_ADDRESS)"
COUPON_ENGINE_ADDRESS="$(get_env_value COUPON_ENGINE_ADDRESS)"
CREDIT_RETIREMENT_ADDRESS="$(get_env_value CREDIT_RETIREMENT_ADDRESS)"

soroban contract invoke \
  --id "$ORACLE_CONSUMER_ADDRESS" \
  --source-account "$SOURCE_ACCOUNT" \
  --network "$NETWORK" \
  -- set_project_registry \
  --caller "$ADMIN_ADDRESS" \
  --registry_id "$PROJECT_REGISTRY_ADDRESS" \
  --nonce 0

soroban contract invoke \
  --id "$PROJECT_REGISTRY_ADDRESS" \
  --source-account "$SOURCE_ACCOUNT" \
  --network "$NETWORK" \
  -- set_oracle_consumer \
  --caller "$ADMIN_ADDRESS" \
  --oracle_consumer_id "$ORACLE_CONSUMER_ADDRESS" \
  --nonce 0

soroban contract invoke \
  --id "$COUPON_ENGINE_ADDRESS" \
  --source-account "$SOURCE_ACCOUNT" \
  --network "$NETWORK" \
  -- register_deduct_caller \
  --caller "$ADMIN_ADDRESS" \
  --deduct_caller "$CREDIT_RETIREMENT_ADDRESS" \
  --nonce 0

# ── Summary ─────────────────────────────────────────────────────
echo "══════════════════════════════════════════════════════════════"
echo "  All contracts deployed to ${NETWORK}"
echo "══════════════════════════════════════════════════════════════"
for contract in "${CONTRACTS[@]}"; do
  [ "$contract" = "shared" ] && continue
  env_key="$(env_key_for_contract "$contract")"
  echo "  ${env_key}=$(get_env_value "$env_key")"
done
echo "══════════════════════════════════════════════════════════════"
