<?php

declare(strict_types=1);

namespace App\Support\Authz;

use App\Domain\Shared\MembershipStatus;
use App\Domain\Shared\PermissionCapability;
use App\Models\Concerns\BelongsToTenantScope;
use App\Models\TenantMembership;
use App\Models\User;

/**
 * B3 R5-01 — real enforcement layer for {@see PermissionCapability}, on top of (never
 * instead of) the existing role ceiling / ABAC checks.
 *
 * Semantics (documented on PermissionCapability itself):
 * - No permission_profile assigned on the active membership → `null` / `true`: legacy
 *   role-only behavior, unchanged for tenants that never adopted profiles.
 * - Profile assigned → the profile's `capabilities` gate the action. Callers MUST still run
 *   their own role/ABAC ceiling check first; this class only ever narrows, never widens it.
 */
final class MembershipCapabilityChecker
{
    public function __construct(
        private readonly PlatformAbac $abac,
    ) {}

    /**
     * @return list<string>|null null = no profile assigned (or platform.super) → unrestricted
     *                            by capability (role ceiling still applies elsewhere).
     */
    public function capabilitiesFor(User $actor, ?string $tenantId): ?array
    {
        if ($tenantId === null || $this->abac->isPlatformSuper($actor)) {
            return null;
        }

        $membership = TenantMembership::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
            ->where('tenant_id', $tenantId)
            ->where('user_id', $actor->id)
            ->where('status', MembershipStatus::Active)
            ->with('permissionProfile')
            ->first();

        if ($membership === null || $membership->permission_profile_id === null) {
            return null;
        }

        /** @var list<string> $capabilities */
        $capabilities = $membership->permissionProfile?->capabilities ?? [];

        return $capabilities;
    }

    /**
     * True when $actor may exercise $capability in $tenantId — i.e. no profile assigned, or
     * the assigned profile lists $capability. Does NOT check role/ABAC; callers still do that.
     */
    public function allows(User $actor, string $tenantId, PermissionCapability $capability): bool
    {
        $capabilities = $this->capabilitiesFor($actor, $tenantId);

        return $capabilities === null || in_array($capability->value, $capabilities, true);
    }
}
