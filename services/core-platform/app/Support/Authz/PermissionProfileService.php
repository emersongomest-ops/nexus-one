<?php

declare(strict_types=1);

namespace App\Support\Authz;

use App\Domain\Membership\PlatformSuperGrantForbiddenException;
use App\Domain\Shared\PermissionCapability;
use App\Domain\Shared\PermissionProfileScope;
use App\Models\PermissionProfile;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

final class PermissionProfileService
{
    public function __construct(
        private readonly PermissionProfilePolicy $policy,
    ) {}

    /**
     * Profiles usable in this tenant, filtered by what the viewer is allowed to see
     * (PermissionProfilePolicy::visibleTo). O(P) where P = profiles assigned to the tenant.
     *
     * @return Collection<int, PermissionProfile>
     */
    public function listForTenant(Tenant $tenant, User $viewer): Collection
    {
        return PermissionProfile::query()
            ->whereHas('tenants', fn ($q) => $q->where('tenants.id', $tenant->id))
            ->with(['ownerTenant:id,name', 'createdBy:id,name,email', 'tenants:id,name'])
            ->orderByDesc('created_at')
            ->get()
            ->filter(fn (PermissionProfile $p) => $this->policy->visibleTo($viewer, $p))
            ->values();
    }

    /** Every profile on the platform — platform.super only (enforced by the caller/policy). */
    public function listAll(): Collection
    {
        return PermissionProfile::query()
            ->with(['ownerTenant:id,name', 'createdBy:id,name,email', 'tenants:id,name'])
            ->orderByDesc('created_at')
            ->get();
    }

    /**
     * @param  list<string>  $capabilities
     * @param  list<string>  $tenantIds  Ignored for scope=tenant (always just the owner tenant).
     */
    public function create(
        User $actor,
        Tenant $currentTenant,
        string $name,
        ?string $description,
        PermissionProfileScope $scope,
        array $capabilities,
        bool $grantsPlatformSuper,
        bool $visibleToClient,
        array $tenantIds,
    ): PermissionProfile {
        if (! $this->policy->createWithScope($actor, $scope, $grantsPlatformSuper)) {
            throw new PlatformSuperGrantForbiddenException(
                'Only platform.super may create a cross-tenant profile or grant platform.super.',
            );
        }

        $capabilities = array_values(array_intersect($capabilities, PermissionCapability::values()));

        return DB::transaction(function () use (
            $actor, $currentTenant, $name, $description, $scope,
            $capabilities, $grantsPlatformSuper, $visibleToClient, $tenantIds,
        ) {
            $profile = PermissionProfile::query()->create([
                'name' => $name,
                'description' => $description,
                'scope' => $scope,
                'owner_tenant_id' => $scope === PermissionProfileScope::Tenant ? $currentTenant->id : null,
                'created_by_user_id' => $actor->id,
                'grants_platform_super' => $grantsPlatformSuper,
                'visible_to_client' => $visibleToClient,
                'capabilities' => $capabilities,
            ]);

            $targetTenantIds = $scope === PermissionProfileScope::Tenant
                ? [$currentTenant->id]
                : array_values(array_unique($tenantIds));

            if ($targetTenantIds !== []) {
                $profile->tenants()->sync($targetTenantIds);
            }

            return $profile->load(['ownerTenant:id,name', 'createdBy:id,name,email', 'tenants:id,name']);
        });
    }

    /**
     * @param  list<string>|null  $capabilities
     * @param  list<string>|null  $tenantIds  scope=platform only; ignored for scope=tenant.
     */
    public function update(
        User $actor,
        PermissionProfile $profile,
        string $currentTenantId,
        ?string $name,
        ?string $description,
        ?array $capabilities,
        ?bool $visibleToClient,
        ?array $tenantIds,
    ): PermissionProfile {
        if (! $this->policy->manageProfile($actor, $profile, $currentTenantId)) {
            throw new PlatformSuperGrantForbiddenException(
                'Not allowed to edit this profile.',
            );
        }

        if ($name !== null) {
            $profile->name = $name;
        }
        if ($description !== null) {
            $profile->description = $description;
        }
        if ($capabilities !== null) {
            $profile->capabilities = array_values(array_intersect($capabilities, PermissionCapability::values()));
        }
        if ($visibleToClient !== null) {
            $profile->visible_to_client = $visibleToClient;
        }
        $profile->save();

        if ($tenantIds !== null && $profile->scope === PermissionProfileScope::Platform) {
            $profile->tenants()->sync(array_values(array_unique($tenantIds)));
        }

        return $profile->fresh(['ownerTenant:id,name', 'createdBy:id,name,email', 'tenants:id,name']) ?? $profile;
    }

    public function delete(User $actor, PermissionProfile $profile, string $currentTenantId): void
    {
        if (! $this->policy->manageProfile($actor, $profile, $currentTenantId)) {
            throw new PlatformSuperGrantForbiddenException(
                'Not allowed to delete this profile.',
            );
        }

        $profile->delete();
    }
}
