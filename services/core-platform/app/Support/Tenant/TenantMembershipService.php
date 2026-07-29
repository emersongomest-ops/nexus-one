<?php

declare(strict_types=1);

namespace App\Support\Tenant;

use App\Domain\Shared\MembershipStatus;
use App\Models\TenantMembership;
use App\Models\Concerns\BelongsToTenantScope;

/**
 * Membership checks without relying on TenantContext (rooms / pre-middleware).
 */
final class TenantMembershipService
{
    public function userHasActiveMembership(int $userId, string $tenantId): bool
    {
        return TenantMembership::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
            ->where('tenant_id', $tenantId)
            ->where('user_id', $userId)
            ->where('status', MembershipStatus::Active)
            ->exists();
    }
}
