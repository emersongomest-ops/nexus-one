# Workspace diagnostics / services hub (e2e: workspace-services.spec.ts)

Feature: Hub de serviços no Diagnóstico
  Como usuário com grant de diagnostics
  Quero inspecionar health dos satélites
  Pelo menu Mais → Sistema

  Scenario: Abrir Diagnóstico via Mais
    Given posso usar diagnostics
    When abro Mais e escolho Diagnóstico
    Then o hub de serviços fica visível
