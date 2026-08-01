<?php

declare(strict_types=1);

namespace App\Policies;

use App\Domain\Shared\MembershipRole;
use App\Domain\Shared\MembershipStatus;
use App\Models\Concerns\BelongsToTenantScope;
use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use App\Support\Tenant\TenantMembershipService;

/** ABAC floor + manage members (RN-AUTH-001 / RN-CORE-005 / ADR-NX-002). */
final class TenantPolicy
{
    public function __construct(
        private readonly TenantMembershipService $memberships,
    ) {}

    public function view(User $user, Tenant $tenant): bool
    {
        return $this->memberships->userHasActiveMembership((int) $user->id, $tenant->id);
    }

    /** Owner or Admin with active membership may manage invites/roles. */
    public function manageMembers(User $user, Tenant $tenant): bool
    {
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
        return $this->memberships->userHasActiveMembership((int) $user->id, $tenant->id);
    }

    /** Platform chat directory — owner/admin (super) somewhere. */
    public function viewPlatformDirectory(User $user): bool
    {
        return $this->memberships->userIsActiveOwnerOrAdminSomewhere((int) $user->id);
    }
}
