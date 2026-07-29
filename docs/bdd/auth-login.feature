Feature: Login e workspace multi-tenant
  Como operador demo
  Quero autenticar e trocar de tenant
  Para operar no Core sem ULID manual

  # RN-AUTH-001 · RN-CORE-005 · RF-NX-003 · RF-NX-004

  Scenario: Login com membership ativa redireciona ao workspace
    Given o Core está seeded com demo@nexus.local
    And estou em "/"
    When informo email "demo@nexus.local" e senha válida
    And submeto o formulário de login
    Then sou redirecionado para "/workspace"
    And vejo o seletor de tenant com "Nexus Demo" e "Nexus Partner"

  Scenario: Login com credenciais inválidas permanece no login
    Given estou em "/"
    When informo email "demo@nexus.local" e senha "errada"
    And submeto o formulário de login
    Then permaneço em "/"
    And vejo mensagem de erro de autenticação

  Scenario: Logout revoga sessão local e volta ao login
    Given estou autenticado no workspace
    When clico em "Sair"
    Then sou redirecionado para "/"
    And sessionStorage não contém access token
