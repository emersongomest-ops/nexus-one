#!/usr/bin/env bash
# Auditoria de dependências (supply chain) — Nexus One portfólio.
# Uso (raiz projects/nexus-one):
#   bash scripts/security-audit.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
fail=0

echo "=== npm audit (Node services) ==="
for svc in web ticket-intelligence analytics notification; do
  if [[ -f "services/$svc/package-lock.json" ]]; then
    echo "--- $svc ---"
    set +e
    audit_out=$(cd "services/$svc" && npm audit --omit=dev --audit-level=high 2>&1)
    audit_rc=$?
    set -e
    echo "$audit_out"
    if [[ "$audit_rc" -ne 0 ]]; then
      # GAP conhecido: next@16 puxa postcss/sharp high; audit fix --force quebra Next (ver VULN_FAILURES.md)
      if [[ "$svc" == "web" ]] && echo "$audit_out" | grep -q 'Will install next@9'; then
        echo "GAP: web npm audit só via next transitive — anotado em docs/security/VULN_FAILURES.md"
      else
        echo "WARN: npm audit high+ em $svc"
        fail=1
      fi
    fi
  elif [[ -f "services/$svc/package.json" ]]; then
    echo "--- $svc (sem lock; skip audit) ---"
  fi
done

echo ""
echo "=== composer audit (via container se disponível) ==="
if docker compose -f compose.platform.yaml ps --status running --services 2>/dev/null | grep -qx core; then
  if ! docker compose -f compose.platform.yaml exec -T core composer audit --no-interaction; then
    echo "WARN: composer audit (core) reportou issues"
    fail=1
  fi
else
  echo "SKIP core composer audit (container core não está up)"
fi

if docker compose -f compose.platform.yaml ps --status running --services 2>/dev/null | grep -qx billing; then
  if ! docker compose -f compose.platform.yaml exec -T billing composer audit --no-interaction; then
    echo "WARN: composer audit (billing) reportou issues"
    fail=1
  fi
else
  echo "SKIP billing composer audit (container billing não está up)"
fi

echo ""
echo "=== Playwright security-smoke ==="
if curl -sf -m 3 "http://127.0.0.1:8001/up" >/dev/null \
  && curl -sf -m 3 "http://127.0.0.1:3002/" >/dev/null; then
  (
    cd services/web
    NEXUS_WEB_BASE="${NEXUS_WEB_BASE:-http://localhost:3002}" \
    NEXT_PUBLIC_API_BASE="${NEXT_PUBLIC_API_BASE:-http://localhost:8001}" \
    NEXT_PUBLIC_ANALYTICS_BASE="${NEXT_PUBLIC_ANALYTICS_BASE:-http://localhost:8008}" \
    NEXT_PUBLIC_BILLING_BASE="${NEXT_PUBLIC_BILLING_BASE:-http://localhost:8007}" \
      npx playwright test e2e/security-smoke.spec.ts --reporter=line
  ) || fail=1
else
  echo "SKIP playwright security-smoke (web :3002 ou core :8001 indisponível)"
fi

echo ""
if [[ "$fail" -ne 0 ]]; then
  echo "security-audit: FALHAS (ver WARN acima)"
  exit 1
fi
echo "security-audit: OK"
exit 0
