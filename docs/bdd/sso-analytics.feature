# SSO analytics / introspect (e2e: sso-analytics.spec.ts, sso-introspect.spec.ts)

Feature: SSO Bearer entre web e satélites
  Como sessão autenticada no Core
  Quero que analytics e demais satélites validem o token
  Via modo introspect padrão do compose

  Scenario: Overview analytics com Bearer do Core
    Given estou autenticado
    When o BFF consulta analytics overview
    Then a resposta não é 401 por falta de SSO
