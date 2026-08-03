# ADR-NX-043 — GMUD entity + work Kanban boards + numbered tickets

## Status

Aceito — 2026-08-03

**Supersedes (parcial):** [ADR-NX-014](ADR-NX-014-ticket-kanban-gmud.md) — status `gmud` e kanban = ticket statuses.

## Contexto

Epic C2 residual: GMUD como entidade de mudança (aprovadores, estágios, vínculo a tickets/cards) e board operacional separado dos statuses de ticket. Números legíveis por tenant+ano.

## Decisão

1. **Sequence allocator** compartilhado (`number_sequences`): prefixos `TK` | `KB` | `GM`, chave `(tenant_id, prefix, year)`, formato `{PREFIX}-{YYYY}-{NNNN}`.
2. **Ticket** persiste coluna `number` (allocate no create; backfill helper para vazios); `serializeTicket` expõe o número real.
3. **Work Kanban** = boards / columns / cards (número `KB-…`). Mover card ≠ mudar status de ticket.
4. **GMUD** entidade com estágios:
   `aguardando_aprovacao → aprovado → analise → desenvolvimento → testes → encerrada`
   (+ `cancelada` a qualquer momento exceto `encerrada`).
   - Mín. 1 aprovador; todos devem aprovar; editar aprovadores só enquanto não houver aprovação completa.
   - Campos: área solicitante, owners (team ids + user ids), `linked_ticket_ids`, `linked_card_ids`, description, planning blob.
5. Status ticket `gmud` permanece no enum/API para **back-compat**; trabalho novo usa entidade GMUD (não criar status gmud nas UIs novas).

## Consequências

- HTTP TI: `/api/v1/boards…`, `/api/v1/gmuds…` (+ approve/advance/cancel).
- Dashboard conta GMUDs **ativas** (stage ≠ encerrada/cancelada), não `ticket.status=gmud`.
- WEB: BFF proxy + Kanban/GMUD tabs apontam para work board / entidade.
- Dívida D-ROAD-C / RN-TI-005 atualizados via TECH_DEBT + domínio TI.
