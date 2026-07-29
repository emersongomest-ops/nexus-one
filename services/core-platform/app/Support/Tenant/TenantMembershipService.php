<?php

declare(strict_types=1);

namespace App\Support\Tenant;

use App\Domain\Shared\MembershipStatus;
use App\Models\Concerns\BelongsToTenantScope;
use App\Models\TenantMembership;
use Illuminate\Support\Collection;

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

    /**
     * Active tenants for a user (login resolution — RN-CORE-005).
     *
     * @return Collection<int, array{id: string, name: string, slug: string, role: string}>
     */
    public function activeTenantsForUser(int $userId): Collection
    {
        return TenantMembership::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
            ->with('tenant:id,name,slug,status')
            ->where('user_id', $userId)
            ->where('status', MembershipStatus::Active)
            ->orderBy('created_at')
            ->get()
            ->filter(fn (TenantMembership $m): bool => $m->tenant !== null && $m->tenant->status === 'active')
            ->map(fn (TenantMembership $m): array => [
                'id' => $m->tenant->id,
                'name' => $m->tenant->name,
                'slug' => $m->tenant->slug,
                'role' => $m->role->value,
            ])
            ->values();
    }
}
