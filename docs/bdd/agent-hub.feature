# Agent Hub — Ticket + Knowledge + IA (e2e / ADR-NX-042)

Feature: Agente de atendimento
  Como owner/admin
  Quero orquestrar ticket → Base → rascunho IA
  Sem confundir com a biblioteca Base ou o chat livre IA

  Scenario: Papéis distintos na navegação
    Given estou autenticado com papel que vê Agente, Base e IA
    When abro Agente, Base e IA
    Then os títulos e notas de papel são semanticamente distintos
