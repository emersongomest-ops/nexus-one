# DOM-WF — Workflow Engine

Produto embutido: regras SE/ENTÃO sem programação (**ADR-NX-031** builder form).

## Exemplo

```
SE Cliente Premium E SLA Crítico
ENTÃO
  Transferir Squad Enterprise
  Enviar WhatsApp
  Enviar Email
  Criar tarefa
  Escalar supervisor
  Registrar auditoria
```

Lab: `POST /api/v1/workflows/rules` com `when_all` + `then_actions` (allowlists).
Persistência SQLite + canvas SE→ENTÃO read-only (**ADR-NX-034**); drag-drop residual.

## Regras seed

- RN-WF-001: Toda ação de workflow é idempotente ou compensável
- RN-WF-002: Execução gera correlation_id + audit
