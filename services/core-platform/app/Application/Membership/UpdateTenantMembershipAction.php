<?php

declare(strict_types=1);

namespace App\Application\Membership;

use App\Domain\Membership\CapabilityDeniedException;
use App\Domain\Membership\LastOwnerRequiredException;
use App\Domain\Shared\MembershipRole;
use App\Domain\Shared\MembershipStatus;
use App\Domain\Shared\PermissionCapability;
use App\Models\Concerns\BelongsToTenantScope;
use App\Models\PermissionProfile;
use App\Models\TenantMembership;
use App\Models\User;
use App\Support\Authz\MembershipCapabilityChecker;
use App\Support\Authz\PlatformAbac;
use App\Support\Tenant\TenantMembershipService;
use Illuminate\Support\Facades\DB;

/** Update role/status/profile/cargo. Blocks demoting/suspending the last active owner. Role caps ADR-NX-011. */
final class UpdateTenantMembershipAction
{
    public function __construct(
        private readonly TenantMembershipService $memberships,
        private readonly PlatformAbac $abac,
        private readonly MembershipCapabilityChecker $capabilities,
    ) {}

    public function execute(
        User $actor,
        TenantMembership $membership,
        ?MembershipRole $role = null,
        ?MembershipStatus $status = null,
        ?array $tags = null,
        ?string $jobTitle = null,
        bool $jobTitleProvided = false,
        ?string $permissionProfileId = null,
        bool $permissionProfileProvided = false,
    ): TenantMembership {
        if (! $this->capabilities->allows($actor, $membership->tenant_id, PermissionCapability::TeamManage)) {
            throw new CapabilityDeniedException(
                'Your permission profile does not grant team.manage; cannot update members.',
            );
        }

        if ($role !== null && ! $this->abac->canAssignMembershipRole($actor, $role)) {
            throw new \App\Domain\Membership\RoleCapExceededException(
                'Role exceeds actor ceiling (ADR-NX-011).',
            );
        }

        if ($permissionProfileProvided && $permissionProfileId !== null && $permissionProfileId !== '') {
            $this->assertProfileInTenant($permissionProfileId, $membership->tenant_id);
        }

        // Security review finding (P1 #5): "check active owners, then save" without a
        // transaction/lock let two concurrent demote/suspend requests both pass the check
        // and both write, leaving the tenant with zero owners. Locking the target row AND
        // re-counting active owners with lockForUpdate() inside one transaction serializes
        // concurrent calls for the same tenant — the second one blocks until the first
        // commits, then sees the real post-update count.
        return DB::transaction(function () use (
            $membership,
            $role,
            $status,
            $tags,
            $jobTitle,
            $jobTitleProvided,
            $permissionProfileId,
            $permissionProfileProvided,
        ) {
            /** @var TenantMembership $locked */
            $locked = TenantMembership::query()
                ->withoutGlobalScope(BelongsToTenantScope::class)
                ->whereKey($membership->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            $becomesNonOwner = $role !== null
                && $locked->role === MembershipRole::Owner
                && $role !== MembershipRole::Owner;

            $becomesInactive = $status !== null
                && $locked->status === MembershipStatus::Active
                && $status !== MembershipStatus::Active;

            if (
                $locked->role === MembershipRole::Owner
                && $locked->status === MembershipStatus::Active
                && ($becomesNonOwner || $becomesInactive)
                && $this->memberships->countActiveOwnersForUpdate($locked->tenant_id) <= 1
            ) {
                throw new LastOwnerRequiredException('Cannot remove or demote the last active owner.');
            }

            if ($role !== null) {
                $locked->role = $role;
            }
            if ($status !== null) {
                $locked->status = $status;
            }
            if ($tags !== null) {
                $locked->tags = \App\Domain\Shared\ChatTag::sanitize($tags);
            }
            if ($permissionProfileProvided) {
                $locked->permission_profile_id = $permissionProfileId !== null && $permissionProfileId !== ''
                    ? $permissionProfileId
                    : null;
            }

            $locked->save();

            if ($jobTitleProvided) {
                $user = User::query()->find($locked->user_id);
                if ($user !== null) {
                    $user->job_title = $jobTitle !== null && trim($jobTitle) !== ''
                        ? trim($jobTitle)
                        : null;
                    $user->save();
                }
            }

            return $locked->fresh(['user:id,name,email,job_title', 'permissionProfile:id,name']) ?? $locked;
        });
    }

    public function findInTenant(string $tenantId, string $membershipId): ?TenantMembership
    {
        return TenantMembership::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
            ->with([
                'user:id,name,email,job_title',
                'permissionProfile:id,name',
            ])
            ->where('tenant_id', $tenantId)
            ->where('id', $membershipId)
            ->first();
    }

    private function assertProfileInTenant(string $profileId, string $tenantId): void
    {
        $ok = PermissionProfile::query()
            ->whereKey($profileId)
            ->whereHas('tenants', fn ($q) => $q->where('tenants.id', $tenantId))
            ->exists();

        abort_unless($ok, 422, 'Permission profile not available in this tenant.');
    }
}
