Feature: GMUD entity and work Kanban
  Como agente do tenant
  Quero GMUD numerada com aprovação e board de trabalho com cards KB
  Para cumprir ADR-NX-043 / RN-TI-005 supersedido

  # ADR-NX-043

  Scenario: Criar GMUD com aprovador mínimo
    Given tenant autenticado
    When POST /api/v1/gmuds com requesting_area e ≥1 approver_user_ids
    Then retorna 201 com number GM-YYYY-NNNN e stage aguardando_aprovacao

  Scenario: Não avança sem todas as aprovações
    Given GMUD com 2 aprovadores e só 1 aprovou
    When POST /api/v1/gmuds/{id}/advance
    Then retorna 422

  Scenario: Card Kanban tem número rastreável
    Given board do tenant
    When POST /api/v1/boards/{id}/cards
    Then card.number casa com KB-YYYY-NNNN

  Scenario: Ticket novo tem TK-YYYY-NNNN
    Given create ticket
    Then ticket.number casa com TK-YYYY-NNNN
