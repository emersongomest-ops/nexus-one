# Accounts CRM — Customer Experience (e2e: accounts-crm.spec.ts)

Feature: Contas CRM no workspace
  Como operador do tenant
  Quero listar e abrir contas CX
  Para não bloquear a UI quando seed demo falhar

  Scenario: Listagem de contas sem 500 falso
    Given estou autenticado no workspace
    When abro a aba Contas
    Then vejo resultados da listagem
    And não vejo "Request failed (500)" por falha de seed
