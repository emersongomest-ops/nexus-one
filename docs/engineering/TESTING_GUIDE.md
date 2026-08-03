# Testing — Nexus One

## Ordem obrigatória (TDD + BDD)

**Sequência fixa (não negociável):**

1. **BDD** (quando houver RN/RF novo) — cenário em `docs/bdd/*.feature` citando `RN-XXX` / `RF-NX-XXX`
2. **Testes de falha** (vermelho) — 401 / 403 / 422 / IDOR / rate / validação — **antes** do código de domínio
3. **Testes de sucesso** (vermelho se feature nova) — happy path API e/ou UI
4. **Implementação** mínima (Action/Domain; controller fino; satélite: store/routes)
5. **Verde** — mesmos testes
6. **Gates** — `security-vuln-suite` (ou casos do escopo) + load `smoke`; Playwright se UI
7. **Logs** — verificar `service` / `X-Service` / `correlation_id` no caminho tocado

Proibido: implementar UI/API e só depois “lembrar” do teste. PHPUnit/Vitest post-hoc ≠ TDD.

Resposta de fatia deve incluir:
`[tdd: fail→pass→code | security: … | load: … | logs: service=…]`

Regra Cursor: `.cursor/rules/11-tdd-security-load.mdc` (raiz Portfólio).

## Camadas

| Camada | Onde | Ferramenta |
|--------|------|------------|
| Unit | Domain/Support / kit | PHPUnit Unit / Vitest |
| API Feature | HTTP + middleware | PHPUnit Feature / Vitest inject |
| UI E2E | browser | Playwright (`services/web`) |
| Segurança | vuln matrix | `scripts/security-vuln-suite.sh` |
| Carga | lab | `scripts/load/run-load.mjs` |
| BDD | critérios legíveis | `docs/bdd/*.feature` |

## Smoke / E2E

```bash
# Core :8001 + web :3002 + seed demo
cd services/web
npm run test:e2e
```

Screenshots locais (gitignored): `e2e/screenshots/*.png`.

## Segurança / carga

```bash
bash tools/quality-baseline.sh          # T9 offline/unit gates
FULL=1 bash tools/quality-baseline.sh   # + local scripts/*-suite (lab)
bash scripts/security-vuln-suite.sh     # lab copy sob /scripts/ (gitignored)
node scripts/load/run-load.mjs --profile smoke
node scripts/load/run-load.mjs --profile scale-10k   # ramp 500→10k; ver LOAD_TESTING.md
```

Checklist vivo: `docs/engineering/QUALITY_BASELINE.md`.

## Demo seed

`demo@nexus.local` / `NEXUS_DEMO_PASSWORD` ou `demo123456`.

## Throttle (auth)

Named limiters `auth-token` / `auth-password` (`config/nexus.php`):
- `testing` / `production` → 5/min (PHPUnit espera 429 no 6º)
- `local` → 60/30 (Playwright)

## Big-O (Actions)

`IssueAuthTokenAction`: O(1) lookup user + O(M) memberships com eager load (sem N+1).

## Gates de aprovação

Norma: `docs/rnf/RNF-NX-004-latency-complexity.md`  
Checklist vivo: `docs/engineering/ACCEPTANCE_CORE_AUTH.md`  
Obs/logs: `docs/observability/OBSERVABILITY_GUIDE.md`

Não fechar fatia Core com Placeholder, N+1, ou job de audit no caminho síncrono de produção.
