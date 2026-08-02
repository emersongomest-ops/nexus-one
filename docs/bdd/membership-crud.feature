Feature: Tenant membership CRUD e include
  Como owner/admin do tenant
  Quero listar, incluir, atualizar e revogar memberships
  Para cumprir RN-CORE-005 / RF-NX-004 / RN-BILL-003

  # RN-CORE-005 · RF-NX-004 · RN-BILL-003 · ADR-NX-002 · ADR-NX-012

  Scenario: Listar memberships do tenant
    Given um owner autenticado com X-Tenant-Id
    When GET /api/v1/memberships
    Then retorna 200 com lista tipada (id, email, role, status)

  Scenario: Incluir usuário por email com senha
    Given um admin autenticado no tenant
    When POST /api/v1/memberships com email, role member e password
    Then cria membership status active
    And dispara evento MembershipInvited

  Scenario: Include bloqueado ao esgotar seats
    Given tenant com NEXUS_MAX_SEATS ativos já ocupados
    When POST /api/v1/memberships para novo email active
    Then retorna 422 SEAT_LIMIT_EXCEEDED

  Scenario: Member não pode gerir memberships
    Given um member autenticado
    When GET ou POST /api/v1/memberships
    Then retorna 403 FORBIDDEN

  Scenario: Não revogar o último owner
    Given um único owner ativo no tenant
    When DELETE da membership desse owner
    Then retorna 422 LAST_OWNER_REQUIRED
