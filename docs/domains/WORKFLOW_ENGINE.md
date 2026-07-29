# DOM-WF — Workflow Engine

Produto embutido: regras SE/ENTÃO sem programação.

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

## Regras seed

- RN-WF-001: Toda ação de workflow é idempotente ou compensável
- RN-WF-002: Execução gera correlation_id + audit
