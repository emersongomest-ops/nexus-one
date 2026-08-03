Feature: Ticket kanban and GMUD (legacy surface)
  Como agente do tenant
  Quero referência ao status gmud legacy
  Para back-compat ADR-NX-014 (supersedido parcialmente por ADR-NX-043)

  # RN-TI-005 · ADR-NX-014 (legacy) → ADR-NX-043

  Scenario: PATCH status gmud permanece na API (back-compat)
    Given ticket open
    When PATCH /api/v1/tickets/{id} com status gmud
    Then retorna 200 com status gmud
    And UI nova NÃO oferece status gmud em tickets (usa entidade GMUD)

  Scenario: Dashboard conta GMUDs ativas (entidade)
    Given GMUD com stage aguardando_aprovacao
    When GET /api/v1/tickets/dashboard
    Then gmud = contagem de entidades ativas (não ticket.status=gmud)

  # Ver também: docs/bdd/gmud-entity-kanban.feature
