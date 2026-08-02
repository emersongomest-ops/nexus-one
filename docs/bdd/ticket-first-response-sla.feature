Feature: First-response SLA and ticket dashboard
  Como agente do tenant
  Quero prazo de 1ª resposta e visão de risco
  Para cumprir RN-TI-003 / RN-TI-004

  # RN-TI-001 · RN-TI-003 · RN-TI-004 · ADR-NX-013

  Scenario: Resposta de agente marca first_response_at
    Given ticket aberto criado por user 7
    When POST reply com x-user-id 9
    Then ticket.first_response_at preenchido

  Scenario: Resposta do criador não conta como 1ª resposta
    Given ticket aberto criado por user 7
    When POST reply com x-user-id 7
    Then first_response_at permanece null

  Scenario: Overdue sem 1ª resposta auto-breach na lista
    Given ticket open com sla_due_at no passado e sem first_response
    When GET /api/v1/tickets
    Then status sla_breached e métrica incrementa

  Scenario: Dashboard agrega contagens
    Given mix de tickets open/at_risk/breached
    When GET /api/v1/tickets/dashboard
    Then retorna open, awaiting_first_response, at_risk, breached
