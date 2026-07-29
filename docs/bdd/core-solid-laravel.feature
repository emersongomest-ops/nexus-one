Feature: Foundation Core SOLID e Laravel 13
  Como engenheiro do Nexus
  Quero seeders via factory, Actions finas, Policy, encrypted e Jobs
  Para cumprir SOLID + RN-AUTH-001 + RN-SEC-001

  # RN-AUTH-001 · RN-CORE-005 · RN-SEC-001

  Scenario: Demo seed usa factories idempotentes
    Given o DatabaseSeeder é executado
    Then existe user demo@nexus.local criado via factory state
    And existem tenants nexus-demo e nexus-partner
    And o user tem memberships owner e admin ativas

  Scenario: Issue token via Action sem RN no controller
    Given credenciais válidas com membership
    When a Action IssueAuthToken é invocada
    Then retorna token Bearer e lista de tenants
    And o controller apenas traduz HTTP

  Scenario: Atributo sensível é encrypted at rest
    Given um User com campo notes_internal
    When persisto o valor em claro
    Then o valor na coluna do banco não é plaintext
    And o model decifra ao acessar o atributo

  Scenario: Policy e superfície Laravel
    Given um membro autenticado do tenant
    When consulta analytics overview
    Then TenantPolicy::view autoriza o acesso
    And reset de senha usa notification enfileirada
    And UserWasCreated dispara listener de auditoria
