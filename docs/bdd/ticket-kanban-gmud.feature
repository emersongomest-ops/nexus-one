Feature: Ticket kanban and GMUD
  Como agente do tenant
  Quero board por status incluindo GMUD
  Para cumprir RN-TI-005

  # RN-TI-005 · ADR-NX-014

  Scenario: Mover ticket para gmud
    Given ticket open
    When PATCH /api/v1/tickets/{id} com status gmud
    Then retorna 200 com status gmud

  Scenario: Dashboard conta gmud
    Given ticket em gmud
    When GET /api/v1/tickets/dashboard
    Then gmud >= 1
