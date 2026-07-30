#!/usr/bin/env bash
# Suite carga + adequação microsserviços — Nexus One
# Fail → fix → retest ≤3 → docs/performance/MICRO_FAILURES.md
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
fail=0
PROFILE="${LOAD_PROFILE:-smoke}"

echo "=== static: timeout/circuit/idempotency presentes ==="
if ! rg -n 'IntrospectGate|INTROSPECT_CIRCUIT_OPEN' services/ticket-intelligence/src services/analytics/src >/dev/null; then
  echo "FAIL: IntrospectGate ausente"
  fail=1
else
  echo "OK: IntrospectGate"
fi
if ! rg -n 'Idempotency-Key|idempotency_key|idempotencyKey|findByIdempotency' services/notification/src >/dev/null; then
  echo "FAIL: idempotency notification ausente"
  fail=1
else
  echo "OK: idempotency notification"
fi

echo ""
echo "=== unit: IntrospectGate (TI) ==="
if [[ -f services/ticket-intelligence/package.json ]]; then
  (cd services/ticket-intelligence && npm test -- --run tests/introspectGate.test.ts) || fail=1
fi

echo ""
echo "=== stack up? ==="
if ! curl -sf -m 3 http://127.0.0.1:8001/up >/dev/null; then
  echo "FAIL: core down"
  fail=1
else
  echo "OK: core"
fi

echo ""
echo "=== Playwright micro-adequacy ==="
if [[ "$fail" -eq 0 ]]; then
  (
    cd services/web
    export NEXUS_WEB_BASE="${NEXUS_WEB_BASE:-http://localhost:3002}"
    export NEXT_PUBLIC_API_BASE="${NEXT_PUBLIC_API_BASE:-http://localhost:8001}"
    export NEXT_PUBLIC_ANALYTICS_BASE="${NEXT_PUBLIC_ANALYTICS_BASE:-http://localhost:8008}"
    export NEXT_PUBLIC_BILLING_BASE="${NEXT_PUBLIC_BILLING_BASE:-http://localhost:8007}"
    export NEXT_PUBLIC_TICKET_INTELLIGENCE_BASE="${NEXT_PUBLIC_TICKET_INTELLIGENCE_BASE:-http://localhost:8003}"
    export NEXUS_NOTIFICATION_BASE="${NEXUS_NOTIFICATION_BASE:-http://localhost:8010}"
    npx playwright test e2e/performance --reporter=line
  ) || fail=1
fi

echo ""
echo "=== load profile=${PROFILE} ==="
if [[ "$fail" -eq 0 ]]; then
  node scripts/load/run-load.mjs --profile "$PROFILE" || fail=1
fi

echo ""
echo "=== docs presentes ==="
for f in docs/performance/MICRO_PERF_MATRIX.md docs/performance/LOAD_TESTING.md docs/performance/MICRO_FAILURES.md; do
  [[ -f "$f" ]] || { echo "FAIL: $f"; fail=1; }
done

echo ""
if [[ "$fail" -ne 0 ]]; then
  echo "micro-perf-suite: FALHOU"
  exit 1
fi
echo "micro-perf-suite: OK"
exit 0
