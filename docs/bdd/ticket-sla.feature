Feature: Ticket Intelligence seed (SLA)
  Como agente do tenant
  Quero criar tickets e marcar SLA breach
  Para cumprir RN-TI-001 (evento obrigatório)

  # RN-TI-001 · DOM-TI · ADR-NX-002

  Scenario: Criar ticket no tenant
    Given membro autenticado
    When POST /api/v1/tickets
    Then cria ticket open com subject

  Scenario: SLA breach dispara evento
    Given ticket aberto
    When POST /api/v1/tickets/{id}/sla-breach
    Then status sla_breached
    And dispara TicketSlaBreached
