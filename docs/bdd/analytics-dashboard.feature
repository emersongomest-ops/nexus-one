Feature: Dashboard analytics overview
  Como operador no workspace
  Quero ver KPIs do tenant via Core
  Sem regra de negócio no browser

  # RN-FE-001 · RN-BILL-001 · RN-AN-002

  Scenario: Overview carrega para membership ativa
    Given estou autenticado no workspace
    When abro a aba Dashboard
    Then vejo KPIs de receita/contas/NPS
    And valores monetários são minor units formatados no front

  Scenario: Períodos 7 30 90 alteram a série sem RN no front
    Given o Dashboard está carregado
    When seleciono período "7"
    Then a API é chamada com period=7
    And o gráfico reflete o payload do Core
