#!/usr/bin/env bash
set -euo pipefail

# ── Source environment ──────────────────────────────────────────
ENV_FILE="${ENV_FILE:-.env.mainnet}"
if [ -f "$ENV_FILE" ]; then
  echo "Sourcing ${ENV_FILE}"
  set -a
  source "$ENV_FILE"
  set +a
fi

# ── Logging ─────────────────────────────────────────────────────
LOG_FILE="deploy-mainnet-$(date +%Y%m%d-%H%M%S).log"
exec > >(tee -a "$LOG_FILE") 2>&1

# ── Configuration ───────────────────────────────────────────────
NETWORK=mainnet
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

declare -A PKG_MAP=(
  ["shared"]="nbbs-shared"
  ["project-registry"]="nbbs-project-registry"
  ["bond-issuer"]="nbbs-bond-issuer"
  ["oracle-consumer"]="nbbs-oracle-consumer"
  ["coupon-engine"]="nbbs-coupon-engine"
  ["dex-router"]="nbbs-dex-router"
  ["credit-retirement"]="nbbs-credit-retirement"
  ["governance"]="nbbs-governance"
)

declare -A ENV_MAP=(
  ["project-registry"]="PROJECT_REGISTRY_ADDRESS"
  ["bond-issuer"]="BOND_ISSUER_ADDRESS"
  ["oracle-consumer"]="ORACLE_CONSUMER_ADDRESS"
  ["coupon-engine"]="COUPON_ENGINE_ADDRESS"
  ["dex-router"]="DEX_ROUTER_ADDRESS"
  ["credit-retirement"]="CREDIT_RETIREMENT_ADDRESS"
  ["governance"]="GOVERNANCE_ADDRESS"
)

# Read a value back from the env file (updated as deployment progresses)
get_env_value() {
  grep "^${1}=" "$ENV_FILE" 2>/dev/null | cut -d= -f2
}

echo ""
echo "⚠️  ⚠️  ⚠️  MAINNET DEPLOYMENT ⚠️  ⚠️  ⚠️"
echo ""
echo "Network:  ${NETWORK}"
echo "Admin:    ${ADMIN_ADDRESS}"
echo "Log file: ${LOG_FILE}"
echo ""
echo "⚠️  This will deploy REAL contracts to MAINNET."
echo "⚠️  Ensure contracts have been audited before proceeding."
echo ""

for contract in "${CONTRACTS[@]}"; do
  pkg="${PKG_MAP[$contract]}"
  wasm_name="${contract//-/_}"
  wasm="contracts/target/wasm32v1-none/release/nbbs_${wasm_name}.wasm"

  echo ""
  echo "══════════════════════════════════════════════════════════════"
  echo "  NEXT: ${contract}"
  echo "══════════════════════════════════════════════════════════════"
  read -p "Continue? (y/N) " -r confirm
  if [[ ! "$confirm" =~ ^[Yy]$ ]]; then
    echo "  ✗ Skipped ${contract}"
    continue
  fi

  echo "── ${contract} ──"

  if [ "$contract" = "shared" ]; then
    echo "  ↪ Building shared library..."
    (cd contracts && cargo build --release --package "$pkg")
    echo "  ✓ Done (library only, no deployment)"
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

  env_key="${ENV_MAP[$contract]}"
  if grep -q "^#\?${env_key}=" "$ENV_FILE" 2>/dev/null; then
    sed -i "s/^#\?${env_key}=.*/${env_key}=${address}/" "$ENV_FILE"
  else
    echo "${env_key}=${address}" >> "$ENV_FILE"
  fi

  echo "  ✓ ${contract} → ${env_key}=${address}"
done

echo ""
echo "══════════════════════════════════════════════════════════════"
echo "  All contracts deployed to ${NETWORK}"
echo "══════════════════════════════════════════════════════════════"
for contract in "${CONTRACTS[@]}"; do
  env_key="${ENV_MAP[$contract]}"
  if [ -n "${env_key:-}" ]; then
    echo "  ${env_key}=$(grep "^${env_key}=" "$ENV_FILE" | cut -d= -f2)"
  fi
done
echo "══════════════════════════════════════════════════════════════"
echo ""
echo "⚠️  Verify contract addresses on Stellar Expert before using in production"
echo "  Log saved to ${LOG_FILE}"
