Feature: Aviso de captura de dados e políticas
  Como visitante/operador
  Quero ver aviso claro sobre captura de dados e links de política
  Para consentir de forma informada antes de usar o produto

  # RN-SEC-001 · RN-FE-001 · LGPD/privacidade

  Scenario: Banner de captura no login até aceite
    Given estou em "/"
    And ainda não aceitei o aviso de dados
    Then vejo o banner de captura de dados
    And vejo links para "/privacy" e "/terms"

  Scenario: Aceite persiste e esconde o banner
    Given o banner de captura está visível
    When aceito o aviso
    Then o banner desaparece
    And o aceite fica em localStorage

  Scenario: Páginas de política são públicas
    Given estou em "/privacy"
    Then vejo o texto da política de privacidade
    Given estou em "/terms"
    Then vejo os termos de uso
