# SECURITY_GUIDE — Nexus One

## Baseline

ABAC (ADR-NX-002) · Classificação (ADR-NX-003) · Multi-tenant isolation · Secrets em env · Audit obrigatório em mutações sensíveis.

## Testes de vulnerabilidade

Ver `VULN_TESTING.md` — Playwright `security-smoke` + `scripts/security-audit.sh`.

## Exemplos de classificação

| Dado | Nível |
|------|-------|
| Logo | Público |
| Nome | Interno |
| Email | Confidencial (login plaintext — sem encrypt-at-rest) |
| CPF / RG | Restrito |
| `notes_internal` / `support_pin` | Confidencial + encrypt-at-rest (ADR-NX-021) |
| `privacy_consents.ip` / `user_agent` | Confidencial + encrypt-at-rest (ADR-NX-037) |

Inventário completo: [`SENSITIVE_FIELDS.md`](./SENSITIVE_FIELDS.md).

## Enforce runtime (ADR-NX-021)

| Nível | Encrypt at rest | AI / KI retrieve default | Export |
|-------|-----------------|--------------------------|--------|
| Público | não | sim | livre (policy) |
| Interno | não | sim | policy |
| Confidencial | sim | **bloqueado** | policy + audit |
| Restrito | sim | **bloqueado** | policy + audit |

## IA

Conteúdo Restrito/Confidencial só entra no contexto se policy + classificação permitirem; citations obrigatórias quando KB usada.
