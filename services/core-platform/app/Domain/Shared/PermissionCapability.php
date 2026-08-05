<?php

declare(strict_types=1);

namespace App\Domain\Shared;

/**
 * Allowlisted capability strings a permission profile can grant.
 *
 * B3 R5-01 + R6 follow-up: real server-side enforcement (not just a front-end hint) for:
 * - **TeamManage** — membership invite (`MembershipCapabilityChecker` + `InviteTenantMemberAction`, Core).
 * - **PermissionsManage** — opening/editing the Permissions screen itself (`PermissionProfilePolicy::manage()`,
 *   Core) — the self-referential case: without this, an admin with an otherwise-narrowed profile could
 *   still grant themselves a broader one.
 * - **AlertsSend** — `POST /api/v1/alerts` (notification satellite, `canSendAlert()` / `hasCapability()`).
 * - **BillingManage** — `AuthPrincipal::canManageBilling()` (billing satellite; introspect now propagates
 *   `capabilities` from Core's `/api/v1/me` into the principal, where before it was silently dropped).
 * - **TicketsManage** — `canManageTickets()` (ticket-intelligence: status/assignee changes, SLA breach).
 * - **WorkflowsManage** — `canManageWorkflows()` (workflow-engine: create/edit/delete/run automation rules).
 * - **KnowledgeManage** — `canManageKnowledge()` (knowledge-intelligence: publish/list-unfiltered; the
 *   publish endpoint previously had NO role/capability gate at all — any tenant member could publish).
 *
 * All satellite-side checks read `capabilities` fed from Core's `/api/v1/me`, using
 * `hasCapability()` from `@nexus-one/satellite-kit` — mirrors `MembershipCapabilityChecker` on Core.
 *
 * Enforcement model (AND, never widens the role ceiling):
 * - Membership has **no** `permission_profile_id` → legacy role-only behavior (backward
 *   compat with tenants that never assigned a profile).
 * - Membership **has** a profile → the pre-existing role/ABAC ceiling check still runs
 *   AND the profile's `capabilities` must additionally contain the required value. A
 *   profile can only narrow what the role would otherwise allow, never grant more.
 *
 * **DiagnosticsView** is deliberately NOT wired to `TenantPolicy::viewDiagnostics()`: that
 * check takes no `Tenant` at all — `platform_diagnostics` is a platform-wide flag on `User`,
 * orthogonal to any tenant role/membership. There is no tenant role ceiling for a
 * `permission_profile` to narrow, so layering `MembershipCapabilityChecker` there would be
 * either a no-op or would have to WIDEN access (grant diagnostics to someone without the
 * platform flag), breaking the narrow-only invariant above. Making this capability real would
 * require a new tenant-scoped diagnostics delegation feature that doesn't exist today — a
 * product decision, not a bug fix. Until then this case stays a front-end hint only — see
 * `docs/engineering/TECH_DEBT.md` (D-AUTHZ-01).
 */
enum PermissionCapability: string
{
    case TicketsManage = 'tickets.manage';
    case TeamManage = 'team.manage';
    case BillingManage = 'billing.manage';
    case WorkflowsManage = 'workflows.manage';
    case AlertsSend = 'alerts.send';
    case KnowledgeManage = 'knowledge.manage';
    case DiagnosticsView = 'diagnostics.view';
    case PermissionsManage = 'permissions.manage';

    /** @return list<string> */
    public static function values(): array
    {
        return array_map(static fn (self $c) => $c->value, self::cases());
    }
}
