Feature: Tenant membership CRUD e invite
  Como owner/admin do tenant
  Quero listar, convidar, atualizar e revogar memberships
  Para cumprir RN-CORE-005 / RF-NX-004

  # RN-CORE-005 · RF-NX-004 · ADR-NX-002

  Scenario: Listar memberships do tenant
    Given um owner autenticado com X-Tenant-Id
    When GET /api/v1/memberships
    Then retorna 200 com lista tipada (id, email, role, status)

  Scenario: Convidar usuário por email
    Given um admin autenticado no tenant
    When POST /api/v1/memberships com email e role member
    Then cria membership status invited
    And dispara evento MembershipInvited

  Scenario: Member não pode gerir memberships
    Given um member autenticado
    When GET ou POST /api/v1/memberships
    Then retorna 403 FORBIDDEN

  Scenario: Não revogar o último owner
    Given um único owner ativo no tenant
    When DELETE da membership desse owner
    Then retorna 422 LAST_OWNER_REQUIRED
