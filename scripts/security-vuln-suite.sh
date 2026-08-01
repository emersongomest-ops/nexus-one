#!/usr/bin/env bash
# Suite completa de vulnerabilidade (automatizada) — Nexus One
# Loop de correção: humano/agente corrige e re-roda; máx 3x por caso → VULN_FAILURES.md
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
fail=0

echo "=== 5/7 static: algos fracos + secrets óbvios ==="
if rg -n --glob '!**/vendor/**' --glob '!**/node_modules/**' --glob '!**/.git/**' \
  -e '\bmd5\s*\(' -e '\bsha1\s*\(' -e 'CREATE.*DES\b' -e 'ALGORITHM.*DES' \
  services/core-platform/app services/billing/app \
  services/analytics/src services/ticket-intelligence/src services/web/src \
  services/ai-gateway/src services/notification/src \
  services/customer-experience/src services/knowledge-intelligence/src \
  services/workflow-engine/src 2>/dev/null; then
  echo "FAIL: possível algo fraco"
  fail=1
else
  echo "OK: sem md5/sha1/DES óbvio no app code"
fi

if rg -n --glob '!**/vendor/**' --glob '!**/node_modules/**' --glob '!**/.env*' \
  -e 'ghp_[A-Za-z0-9]{20,}' -e 'sk_live_[A-Za-z0-9]+' \
  services 2>/dev/null; then
  echo "FAIL: possível segredo hardcoded"
  fail=1
else
  echo "OK: sem padrões ghp_/sk_live_ no código"
fi

echo ""
echo "=== 7 supply chain: npm + composer audit ==="
bash scripts/security-audit.sh || fail=1

echo ""
echo "=== Playwright vuln-suite + security-smoke ==="
if curl -sf -m 3 http://127.0.0.1:8001/up >/dev/null && curl -sf -m 3 http://127.0.0.1:3002/ >/dev/null; then
  (
    cd services/web
    export NEXUS_WEB_BASE="${NEXUS_WEB_BASE:-http://localhost:3002}"
    export NEXT_PUBLIC_API_BASE="${NEXT_PUBLIC_API_BASE:-http://localhost:8001}"
    export NEXT_PUBLIC_ANALYTICS_BASE="${NEXT_PUBLIC_ANALYTICS_BASE:-http://localhost:8008}"
    export NEXT_PUBLIC_BILLING_BASE="${NEXT_PUBLIC_BILLING_BASE:-http://localhost:8007}"
    export NEXT_PUBLIC_TICKET_INTELLIGENCE_BASE="${NEXT_PUBLIC_TICKET_INTELLIGENCE_BASE:-http://localhost:8003}"
    export NEXT_PUBLIC_AI_GATEWAY_BASE="${NEXT_PUBLIC_AI_GATEWAY_BASE:-http://localhost:8005}"
    export NEXT_PUBLIC_CX_BASE="${NEXT_PUBLIC_CX_BASE:-http://localhost:8002}"
    export NEXT_PUBLIC_KI_BASE="${NEXT_PUBLIC_KI_BASE:-http://localhost:8004}"
    export NEXT_PUBLIC_WF_BASE="${NEXT_PUBLIC_WF_BASE:-http://localhost:8006}"
    export NEXUS_NOTIFICATION_BASE="${NEXUS_NOTIFICATION_BASE:-http://localhost:8010}"
    npx playwright test e2e/security --reporter=line
  ) || fail=1
else
  echo "FAIL: stack core/web indisponível"
  fail=1
fi

echo ""
echo "=== 12 processo: docs security presentes ==="
for f in docs/security/VULN_MATRIX.md docs/security/VULN_TESTING.md docs/security/VULN_FAILURES.md; do
  if [[ ! -f "$f" ]]; then
    echo "FAIL: falta $f"
    fail=1
  else
    echo "OK: $f"
  fi
done

echo ""
echo "=== 3 SO: containers Node não root (quando up) ==="
for svc in analytics ticket-intelligence notification ai-gateway customer-experience knowledge-intelligence workflow-engine; do
  if docker compose -f compose.platform.yaml ps --status running --services 2>/dev/null | grep -qx "$svc"; then
    uid=$(docker compose -f compose.platform.yaml exec -T "$svc" id -u 2>/dev/null | tr -d '\r' || echo 0)
    if [[ "$uid" == "0" ]]; then
      echo "FAIL: $svc roda como uid 0"
      fail=1
    else
      echo "OK: $svc uid=$uid"
    fi
  fi
done

echo ""
if [[ "$fail" -ne 0 ]]; then
  echo "security-vuln-suite: FALHOU — corrigir, retestar (máx 3x) ou anotar em docs/security/VULN_FAILURES.md"
  exit 1
fi
echo "security-vuln-suite: OK"
exit 0
