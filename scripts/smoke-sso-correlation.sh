#!/usr/bin/env bash
# Smoke SSO + correlation across Nexus services (RNF-NX-005 / ADR-NX-008).
# Usage: bash scripts/smoke-sso-correlation.sh
set -euo pipefail

CORR="${NEXUS_CORR_ID:-smoke-$(date +%s)}"
CORE="${NEXUS_CORE_URL:-http://localhost:8001}"
TI="${NEXUS_TI_URL:-http://localhost:8003}"
BILLING="${NEXUS_BILLING_URL:-http://localhost:8007}"
ANALYTICS="${NEXUS_ANALYTICS_URL:-http://localhost:8008}"

pass=0
fail=0
skip=0

check_header() {
  local name="$1" url="$2" expect_service="$3"
  local hdrs
  if ! hdrs=$(curl -sS -D - -o /dev/null -H "X-Correlation-Id: ${CORR}" "$url" 2>/dev/null); then
    echo "SKIP  $name ($url unreachable)"
    skip=$((skip + 1))
    return
  fi
  local got
  got=$(printf '%s' "$hdrs" | tr -d '\r' | awk -F': ' 'tolower($1)=="x-correlation-id"{print $2; exit}')
  local svc
  svc=$(printf '%s' "$hdrs" | tr -d '\r' | awk -F': ' 'tolower($1)=="x-service"{print $2; exit}')
  if [[ "$got" == "$CORR" ]]; then
    echo "OK    $name correlation=$got service=${svc:-?}"
    pass=$((pass + 1))
  else
    echo "FAIL  $name expected correlation=$CORR got=${got:-<missing>}"
    fail=$((fail + 1))
  fi
  if [[ -n "$expect_service" && -n "$svc" && "$svc" != "$expect_service" ]]; then
    echo "WARN  $name expected X-Service=$expect_service got=$svc"
  fi
}

echo "correlation_id=$CORR"
check_header "core/up" "${CORE}/up" "core-platform"
check_header "ti/health" "${TI}/health" "ticket-intelligence"
check_header "billing/up" "${BILLING}/up" "billing"
check_header "analytics/health" "${ANALYTICS}/health" "analytics"

echo "---"
echo "pass=$pass fail=$fail skip=$skip"
if [[ "$fail" -gt 0 ]]; then
  exit 1
fi
# Soft-OK if at least Core passed (satellites may be down locally)
if [[ "$pass" -lt 1 ]]; then
  echo "No service answered — start Core at least."
  exit 2
fi
exit 0
