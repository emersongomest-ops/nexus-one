Feature: Ticket team and area
  Como agente do tenant
  Quero atribuir equipe e área ao ticket
  Para cumprir RN-TI-006

  # RN-TI-006 · ADR-NX-015

  Scenario: Criar ticket com team e area
    Given membro autenticado
    When POST /api/v1/tickets com team support e area n1
    Then retorna 201 com team/area

  Scenario: PATCH atualiza team/area
    Given ticket existente
    When PATCH com team ops e area n2
    Then retorna 200 com valores novos
