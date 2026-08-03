# Quality baseline transversal — Nexus One (T9)

Gate unificado de **TDD + performance + security** para fechar fatias e o goal-loop de qualidade UX.

## Comando

```bash
cd projects/nexus-one
bash tools/quality-baseline.sh          # offline/unit (default)
FULL=1 bash tools/quality-baseline.sh   # + local scripts/*-suite (lab up)
```

Exit `0` = verde; `1` = falhou algum gate.

`/scripts/` permanece gitignored (lab/ops). O gate versionado vive em `tools/quality-baseline.sh`.

## O que roda (default)

| Gate | Evidência |
|------|-----------|
| Docs | `TESTING_GUIDE`, `SECURITY_GUIDE`, `VULN_*`, `LOAD_TESTING`, `RNF-NX-004`, este arquivo |
| Static security | sem md5/sha1/DES óbvio; sem `ghp_`/`sk_live_` em `services/` |
| Container web | `USER node` no `services/web/Dockerfile` (AUDIT SEC-02) |
| Perf honesty | `honest_label=ramp-2k-executed` + `scale-ramp-2k-last-report.json` (PERF-01) |
| Vitest | `intelligenceRoles`, `workspaceNav`, `activityLabels`, `qualityBaselineMeta` |
| PHPUnit | `TenantAuditActivityTest` (se PHP ≥ 8.5 no PATH/Laragon) |

## FULL=1 (lab)

- `scripts/security-vuln-suite.sh`
- `scripts/micro-perf-suite.sh` (`LOAD_PROFILE=smoke` por padrão)

Não declarar “10k OK” sem stage real — ver `LOAD_TESTING.md` / `MICRO_FAILURES.md`.

## Norma

- Ordem TDD: `docs/engineering/TESTING_GUIDE.md` + regra `.cursor/rules/11-tdd-security-load.mdc`
- Segurança: `docs/security/SECURITY_GUIDE.md` + `VULN_MATRIX.md`
- Perf/Big-O: `docs/rnf/RNF-NX-004-latency-complexity.md`

## Resíduo aceito (não bloqueia unit baseline)

- SEC-01 Next/postcss/sharp — aguarda patch upstream (`VULN_FAILURES.md`)
- Scale 5k/10k — só em Linux nativo (Win Docker capped)
- Chat/AIG body ainda plaintext — residual pós T8
- Saga multi-serviço — `MICRO_FAILURES.md` / TECH_DEBT

Última revisão: 2026-08-03 · T9.
