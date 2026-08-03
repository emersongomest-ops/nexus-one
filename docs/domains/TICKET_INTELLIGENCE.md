# DOM-TI — Ticket Intelligence

Microsserviço. Além de “chamado”: inteligência operacional.

| Capacidade | Descrição |
|------------|-----------|
| Triagem automática | Roteamento inicial |
| Classificação | Taxonomia + modelo |
| Priorização | Severidade × cliente × contrato |
| Detecção de SLA | Relógios e risco de breach |
| Sugestão de atendente | Skills + carga + ABAC |
| Sugestão de resposta | Com citação de KB |
| Análise de sentimento | Contínua no ciclo |

## Regras seed

- RN-TI-001: SLA breach gera evento + workflow obrigatório
- RN-TI-002: Sugestão de resposta exige citation IDs da KB
- RN-TI-003: Relógio = 1ª resposta (autor ≠ criador); overdue → auto-breach (ADR-NX-013)
- RN-TI-004: Dashboard com contagens open / awaiting / at_risk / breached
- RN-TI-005: Status `gmud` legacy (ADR-NX-014); **GMUD entidade + work Kanban boards** (ADR-NX-043)
- RN-TI-006: `team` / `area` no ticket + filtros (ADR-NX-015)
