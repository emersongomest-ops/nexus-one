<?php

declare(strict_types=1);

namespace App\Application\Membership;

use App\Domain\Membership\LastOwnerRequiredException;
use App\Domain\Shared\MembershipRole;
use App\Domain\Shared\MembershipStatus;
use App\Models\Concerns\BelongsToTenantScope;
use App\Models\TenantMembership;
use App\Models\User;
use App\Support\Authz\PlatformAbac;
use App\Support\Tenant\TenantMembershipService;

/** Update role/status. Blocks demoting/suspending the last active owner. Role caps ADR-NX-011. */
final class UpdateTenantMembershipAction
{
    public function __construct(
        private readonly TenantMembershipService $memberships,
        private readonly PlatformAbac $abac,
    ) {}

    public function execute(
        User $actor,
        TenantMembership $membership,
        ?MembershipRole $role = null,
        ?MembershipStatus $status = null,
        ?array $tags = null,
    ): TenantMembership {
        if ($role !== null && ! $this->abac->canAssignMembershipRole($actor, $role)) {
            throw new \App\Domain\Membership\RoleCapExceededException(
                'Role exceeds actor ceiling (ADR-NX-011).',
            );
        }

        $becomesNonOwner = $role !== null
            && $membership->role === MembershipRole::Owner
            && $role !== MembershipRole::Owner;

        $becomesInactive = $status !== null
            && $membership->status === MembershipStatus::Active
            && $status !== MembershipStatus::Active;

        if (
            $membership->role === MembershipRole::Owner
            && $membership->status === MembershipStatus::Active
            && ($becomesNonOwner || $becomesInactive)
            && $this->memberships->countActiveOwners($membership->tenant_id) <= 1
        ) {
            throw new LastOwnerRequiredException('Cannot remove or demote the last active owner.');
        }

        if ($role !== null) {
            $membership->role = $role;
        }
        if ($status !== null) {
            $membership->status = $status;
        }
        if ($tags !== null) {
            $membership->tags = \App\Domain\Shared\ChatTag::sanitize($tags);
        }

        $membership->save();

        return $membership->fresh(['user:id,name,email']) ?? $membership;
    }

    public function findInTenant(string $tenantId, string $membershipId): ?TenantMembership
    {
        return TenantMembership::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
            ->with('user:id,name,email')
            ->where('tenant_id', $tenantId)
            ->where('id', $membershipId)
            ->first();
    }
}
