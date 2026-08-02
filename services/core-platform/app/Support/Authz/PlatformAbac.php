<?php

declare(strict_types=1);

namespace App\Support\Authz;

use App\Domain\Shared\MembershipRole;
use App\Models\User;
use App\Support\Tenant\TenantMembershipService;

/**
 * ABAC helpers for platform.super / tenant.role ceilings (ADR-NX-011).
 */
final class PlatformAbac
{
    public function __construct(
        private readonly TenantMembershipService $memberships,
    ) {}

    public function isPlatformSuper(?User $user): bool
    {
        return $user !== null && (bool) $user->is_platform_super;
    }

    public function canPlatformDiagnostics(?User $user): bool
    {
        if ($user === null) {
            return false;
        }

        return (bool) $user->is_platform_super || (bool) $user->platform_diagnostics;
    }

    /**
     * @return array{
     *   platform: array{super: bool, diagnostics: bool},
     *   tenant: array{role: string|null, membership_status: string|null}
     * }
     */
    public function subjectAttributes(User $user, ?string $tenantId): array
    {
        $role = $tenantId !== null
            ? $this->memberships->activeRoleForUser((int) $user->id, $tenantId)
            : null;

        return [
            'platform' => [
                'super' => $this->isPlatformSuper($user),
                'diagnostics' => $this->canPlatformDiagnostics($user),
            ],
            'tenant' => [
                'role' => $role,
                'membership_status' => $role !== null ? 'active' : null,
            ],
        ];
    }

    public function canAssignMembershipRole(User $actor, MembershipRole $target): bool
    {
        if ($this->isPlatformSuper($actor)) {
            return true;
        }

        $ceiling = $this->membershipRoleCeiling($actor);

        return $ceiling !== null && $this->roleRank($target) <= $this->roleRank($ceiling);
    }

    public function canGrantPlatformSuper(User $actor): bool
    {
        return $this->isPlatformSuper($actor);
    }

    public function membershipRoleCeiling(User $actor): ?MembershipRole
    {
        if ($this->isPlatformSuper($actor)) {
            return MembershipRole::Owner;
        }

        $tenantId = \App\Support\Tenant\TenantContext::check();
        if ($tenantId === null) {
            return null;
        }

        $role = $this->memberships->activeRoleForUser((int) $actor->id, $tenantId);
        if ($role === null) {
            return null;
        }

        return match ($role) {
            MembershipRole::Owner->value => MembershipRole::Owner,
            MembershipRole::Admin->value => MembershipRole::Admin,
            default => null,
        };
    }

    private function roleRank(MembershipRole $role): int
    {
        return match ($role) {
            MembershipRole::Member, MembershipRole::Agent => 1,
            MembershipRole::Admin => 2,
            MembershipRole::Owner => 3,
        };
    }
}
