# Testes de vulnerabilidade (portfólio)

## Camadas

| Camada | Como | O que cobre |
|--------|------|-------------|
| Unit/Feature PHP | `php artisan test` no Core | Auth 401/403, tenant isolation, policies |
| Playwright functional | `npx playwright test` | Login, SSO, privacy |
| **Playwright vuln-suite** | `e2e/security/vuln-suite.spec.ts` | Cats 1–8 + 12 (injeção…headers, rate, IDOR, SSRF…) |
| **Playwright security-smoke** | `e2e/security-smoke.spec.ts` | Authz anônimo, XSS, CORS, IDOR |
| **Suite orquestrada** | `bash scripts/security-vuln-suite.sh` | static algos/secrets + audit + Playwright + docs + uid≠0 |
| **Dependency audit** | `bash scripts/security-audit.sh` | `npm audit` + `composer audit` |

Semgrep: não instalado no host — opcional (`pipx install semgrep`).

## Rodar

```bash
cd projects/nexus-one
docker compose -f compose.platform.yaml up -d

bash scripts/security-vuln-suite.sh

# só Playwright security:
cd services/web
NEXUS_WEB_BASE=http://localhost:3002 npx playwright test e2e/security
```

## Loop de correção

Falha → corrigir → retestar. **Máx. 3 tentativas** no mesmo sintoma → `docs/security/VULN_FAILURES.md`.

## Escopo consciente

- Módulos scaffold vazios (CX, KI, AI-GW, WF) **fora** do scan runtime.
- Cats **9 IoT / 10 Mobile / 11 Física** = **N/A**.
- Rede avançada (ARP/DNS/Wi-Fi/DDoS) = **N/A** no lab local.
- HTTP sem TLS é esperado no compose local (documentado).
- Baseline: `.cursor/rules/06-seguranca-baseline.mdc` + matriz `VULN_MATRIX.md`.

## Armadilha Windows

Processos `node` locais em 8003/8008 competem com Docker e mascaram headers/código novo. Antes da suite: liberar portas ou matar os PIDs locais.
