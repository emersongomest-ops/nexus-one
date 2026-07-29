Feature: Reset de senha
  Como usuário com membership
  Quero redefinir a senha sem vazar existência de email
  Para recuperar acesso com segurança

  # RN-AUTH-001

  Scenario: Forgot password sempre responde sucesso genérico
    Given estou em "/forgot-password"
    When solicito reset para "missing@example.com"
    Then vejo mensagem de sucesso genérica
    And a API não revela se o email existe

  Scenario: Em local com mailer log, forgot devolve debug_reset_url
    Given APP_ENV é local e mailer é log
    And existe usuário "demo@nexus.local"
    When solicito reset para "demo@nexus.local"
    Then a API inclui "debug_reset_url"
    And a UI pode exibir o link de reset local

  Scenario: Reset com token inválido mostra erro i18n
    Given estou em "/reset-password" com token inválido
    When submeto nova senha válida
    Then vejo mensagem de token inválido (INVALID_RESET_TOKEN)
