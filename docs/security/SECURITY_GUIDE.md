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
| Email | Confidencial |
| CPF / RG | Restrito |

## IA

Conteúdo Restrito/Confidencial só entra no contexto se policy + classificação permitirem; citations obrigatórias quando KB usada.
