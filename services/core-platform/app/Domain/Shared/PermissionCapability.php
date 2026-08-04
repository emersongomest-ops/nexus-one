<?php

declare(strict_types=1);

namespace App\Domain\Shared;

/**
 * Allowlisted capability strings a permission profile can grant.
 *
 * B3 R5-01: real server-side enforcement (not just a front-end hint) for
 * **TeamManage** (membership invite — `App\Support\Authz\MembershipCapabilityChecker` +
 * `InviteTenantMemberAction`) and **AlertsSend** (notification satellite's
 * `POST /api/v1/alerts` — `hasCapability()` from `@nexus-one/satellite-kit`, fed by
 * `capabilities` on Core's `/api/v1/me`). Expanding to the remaining cases incrementally.
 *
 * Enforcement model (AND, never widens the role ceiling):
 * - Membership has **no** `permission_profile_id` → legacy role-only behavior (backward
 *   compat with tenants that never assigned a profile).
 * - Membership **has** a profile → the pre-existing role/ABAC ceiling check still runs
 *   AND the profile's `capabilities` must additionally contain the required value. A
 *   profile can only narrow what the role would otherwise allow, never grant more.
 *
 * The other cases below (TicketsManage, BillingManage, WorkflowsManage, KnowledgeManage,
 * DiagnosticsView, PermissionsManage) remain additive hints only, per satellite/front-end
 * consumption — see `docs/engineering/TECH_DEBT.md` (D-AUTHZ-01).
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
