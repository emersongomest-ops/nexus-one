<?php

declare(strict_types=1);

namespace App\Support\Authz;

use App\Domain\Shared\PermissionProfileScope;
use App\Models\PermissionProfile;
use App\Models\Tenant;
use App\Models\User;
use App\Support\Tenant\TenantMembershipService;

/**
 * RN request: "só o super vai poder dar permissão full do sistema... o adm do sistema o
 * máximo que ele pode criar é outro adm de sistema, ambos vão ter acesso aos perfis, mas não
 * deve aparecer perfis acima do adm de sistema para ele" — encoded here rather than in the
 * controller so the same rules apply to every entry point (list filtering, create, edit).
 */
final class PermissionProfilePolicy
{
    public function __construct(
        private readonly PlatformAbac $abac,
        private readonly TenantMembershipService $memberships,
    ) {}

    /** Owner/admin of the tenant, or platform.super, may open the Permissions screen. */
    public function manage(User $user, Tenant $tenant): bool
    {
        if ($this->abac->isPlatformSuper($user)) {
            return true;
        }

        $role = $this->memberships->activeRoleForUser((int) $user->id, $tenant->id);

        return $role === 'owner' || $role === 'admin';
    }

    /** Only platform.super may create a profile that spans tenants or grants platform.super. */
    public function createWithScope(User $user, PermissionProfileScope $scope, bool $grantsPlatformSuper): bool
    {
        if ($this->abac->isPlatformSuper($user)) {
            return true;
        }

        return $scope === PermissionProfileScope::Tenant && ! $grantsPlatformSuper;
    }

    /** Edit/delete: super manages anything; a tenant admin only manages their OWN creations. */
    public function manageProfile(User $user, PermissionProfile $profile, string $currentTenantId): bool
    {
        if ($this->abac->isPlatformSuper($user)) {
            return true;
        }

        return $profile->scope === PermissionProfileScope::Tenant
            && $profile->owner_tenant_id === $currentTenantId
            && ! $profile->grants_platform_super;
    }

    /**
     * "Não aparecer perfis acima do nível dele" for a non-super viewer: hide any profile that
     * grants platform.super UNLESS explicitly flagged visible_to_client.
     */
    public function visibleTo(User $user, PermissionProfile $profile): bool
    {
        if ($this->abac->isPlatformSuper($user)) {
            return true;
        }

        return ! $profile->grants_platform_super || $profile->visible_to_client;
    }
}
