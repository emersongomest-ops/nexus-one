Feature: Billing planos, assinatura e uso
  Como owner do tenant
  Quero ver planos, assinar e registrar consumo
  Para cumprir RN-BILL-001 e RN-BILL-002

  # RN-BILL-001 · RN-BILL-002 · ADR-NX-001

  Scenario: Listar planos com preços em minor units
    Given um membro autenticado com tenant
    When GET /api/v1/billing/plans
    Then cada plano expõe price_minor int + currency

  Scenario: Assinar plano
    Given um owner autenticado
    When POST /api/v1/billing/subscription com plan_id
    Then cria TenantSubscription active
    And GET subscription retorna o plano tipado

  Scenario: Registrar uso com request_id
    Given assinatura ativa
    When POST /api/v1/billing/usage com request_id e units
    Then persiste UsageEvent amarrado ao request_id
