<?php

declare(strict_types=1);

namespace App\Policies;

use App\Domain\Shared\MembershipRole;
use App\Domain\Shared\MembershipStatus;
use App\Models\Concerns\BelongsToTenantScope;
use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use App\Support\Authz\PlatformAbac;
use App\Support\Tenant\TenantMembershipService;

/** ABAC floor + manage members (RN-AUTH-001 / RN-CORE-005 / ADR-NX-002 / ADR-NX-011). */
final class TenantPolicy
{
    public function __construct(
        private readonly TenantMembershipService $memberships,
        private readonly PlatformAbac $abac,
    ) {}

    public function view(User $user, Tenant $tenant): bool
    {
        if ($this->abac->isPlatformSuper($user)) {
            return true;
        }

        return $this->memberships->userHasActiveMembership((int) $user->id, $tenant->id);
    }

    /** Owner/Admin on tenant OR platform.super may manage members. */
    public function manageMembers(User $user, Tenant $tenant): bool
    {
        if ($this->abac->isPlatformSuper($user)) {
            return true;
        }

        return TenantMembership::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
            ->where('tenant_id', $tenant->id)
            ->where('user_id', $user->id)
            ->where('status', MembershipStatus::Active)
            ->whereIn('role', [MembershipRole::Owner, MembershipRole::Admin])
            ->exists();
    }

    /** Any active member may list peers for chat (no emails beyond membership). */
    public function viewDirectory(User $user, Tenant $tenant): bool
    {
        return $this->view($user, $tenant);
    }

    /** ENV-01 — create/update/list environments (tenants). platform.super only. */
    public function managePlatformTenants(User $user): bool
    {
        return $this->abac->isPlatformSuper($user);
    }

    /**
     * Security review finding (P1): this used to also allow any owner/admin "somewhere" —
     * i.e. an admin of ONE tenant could read every user's name/email/tenant/role across the
     * ENTIRE platform, not just their own tenant. "Being admin in some tenant" was never a
     * platform-wide privilege; it was a convenience for chat's role/system broadcast, but a
     * feature convenience is not a security grant. Restricted to platform.super only —
     * broadcasting to "role" or "system" audiences is now a platform.super action (see
     * services/web /api/chat route, which enforces the same thing before calling this).
     */
    public function viewPlatformDirectory(User $user): bool
    {
        return $this->abac->isPlatformSuper($user);
    }

    /** Diagnostics / probes — platform.super or platform.diagnostics grant. */
    public function viewDiagnostics(User $user): bool
    {
        return $this->abac->canPlatformDiagnostics($user);
    }
}
