#!/usr/bin/env bash
# Quality baseline transversal (T9) — TDD/perf/security gates for Nexus One.
# Default: offline/unit checks (no Playwright/load). FULL=1 enables lab suites.
# Usage:
#   bash tools/quality-baseline.sh
#   FULL=1 bash tools/quality-baseline.sh
# Note: /scripts/ is gitignored (lab copies). FULL=1 needs local scripts/*-suite.sh.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
fail=0
FULL="${FULL:-0}"

php_bin() {
  if command -v php >/dev/null 2>&1; then
    command -v php
    return
  fi
  local cand
  for cand in \
    /d/laragon/bin/php/php-8.5.8-nts-Win32-vs17-x64/php.exe \
    /c/laragon/bin/php/php-8.5.8-nts-Win32-vs17-x64/php.exe; do
    if [[ -x "$cand" ]]; then
      echo "$cand"
      return
    fi
  done
  return 1
}

echo "=== T9 quality baseline (FULL=$FULL) ==="

echo ""
echo "=== docs: engineering + security + performance ==="
for f in \
  docs/engineering/TESTING_GUIDE.md \
  docs/engineering/QUALITY_BASELINE.md \
  docs/engineering/TECH_DEBT.md \
  docs/security/SECURITY_GUIDE.md \
  docs/security/VULN_MATRIX.md \
  docs/security/VULN_FAILURES.md \
  docs/performance/LOAD_TESTING.md \
  docs/performance/MICRO_FAILURES.md \
  docs/rnf/RNF-NX-004-latency-complexity.md; do
  if [[ ! -f "$f" ]]; then
    echo "FAIL: missing $f"
    fail=1
  else
    echo "OK: $f"
  fi
done

echo ""
echo "=== security static: weak algos / obvious secrets ==="
if rg -n --glob '!**/vendor/**' --glob '!**/node_modules/**' --glob '!**/.git/**' \
  -e '\bmd5\s*\(' -e '\bsha1\s*\(' -e 'CREATE.*DES\b' -e 'ALGORITHM.*DES' \
  services/core-platform/app services/billing/app \
  services/analytics/src services/ticket-intelligence/src services/web/src \
  services/ai-gateway/src services/notification/src \
  services/customer-experience/src services/knowledge-intelligence/src \
  services/workflow-engine/src 2>/dev/null; then
  echo "FAIL: possible weak algo"
  fail=1
else
  echo "OK: no obvious md5/sha1/DES in app code"
fi

if rg -n --glob '!**/vendor/**' --glob '!**/node_modules/**' --glob '!**/.env*' \
  -e 'ghp_[A-Za-z0-9]{20,}' -e 'sk_live_[A-Za-z0-9]+' \
  services 2>/dev/null; then
  echo "FAIL: possible hardcoded secret"
  fail=1
else
  echo "OK: no ghp_/sk_live_ patterns in services/"
fi

echo ""
echo "=== security: web Dockerfile non-root (SEC-02) ==="
if rg -n '^USER node' services/web/Dockerfile >/dev/null; then
  echo "OK: services/web/Dockerfile USER node"
else
  echo "FAIL: services/web/Dockerfile missing USER node"
  fail=1
fi

echo ""
echo "=== perf: honest scale report label (PERF-01) ==="
if rg -n '"honest_label"\s*:\s*"ramp-2k-executed"' docs/performance/scale-10k-last-report.json >/dev/null \
  && [[ -f docs/performance/scale-ramp-2k-last-report.json ]]; then
  echo "OK: scale report honest_label + ramp-2k artifact"
else
  echo "FAIL: scale report missing honest_label/ramp-2k artifact"
  fail=1
fi

echo ""
echo "=== tdd unit: web role/nav/audit gates ==="
(
  cd services/web
  npx vitest run \
    src/lib/intelligenceRoles.test.ts \
    src/lib/workspaceNav.test.ts \
    src/lib/activityLabels.test.ts \
    src/lib/qualityBaselineMeta.test.ts
) || fail=1

echo ""
echo "=== tdd unit: core tenant audit (PHPUnit) ==="
PHP_BIN="$(php_bin || true)"
if [[ -n "${PHP_BIN}" ]]; then
  (
    cd services/core-platform
    "$PHP_BIN" artisan test --filter=TenantAuditActivityTest
  ) || fail=1
else
  echo "SKIP: php not found for TenantAuditActivityTest"
fi

if [[ "$FULL" == "1" ]]; then
  echo ""
  echo "=== FULL: security-vuln-suite ==="
  if [[ -f scripts/security-vuln-suite.sh ]]; then
    bash scripts/security-vuln-suite.sh || fail=1
  else
    echo "FAIL: scripts/security-vuln-suite.sh missing (lab copy; /scripts/ is gitignored)"
    fail=1
  fi

  echo ""
  echo "=== FULL: micro-perf / load smoke ==="
  if [[ -f scripts/micro-perf-suite.sh ]]; then
    bash scripts/micro-perf-suite.sh || fail=1
  else
    echo "FAIL: scripts/micro-perf-suite.sh missing (lab copy; /scripts/ is gitignored)"
    fail=1
  fi
else
  echo ""
  echo "=== lab suites skipped (set FULL=1; requires local scripts/ copies) ==="
fi

echo ""
if [[ "$fail" -ne 0 ]]; then
  echo "quality-baseline: FAIL"
  exit 1
fi
echo "quality-baseline: OK"
exit 0
