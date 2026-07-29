<?php

declare(strict_types=1);

namespace App\Support\Tenant;

use App\Domain\Shared\MembershipRole;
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

    /** Role claim for SSO introspect (/api/v1/me) — ADR-NX-008. */
    public function activeRoleForUser(int $userId, string $tenantId): ?string
    {
        $membership = TenantMembership::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
            ->where('tenant_id', $tenantId)
            ->where('user_id', $userId)
            ->where('status', MembershipStatus::Active)
            ->first();

        return $membership?->role->value;
    }

    /**
     * Active tenants for a user (login resolution — RN-CORE-005).
     * Time: O(M) memberships, 1 query + eager tenant (no N+1; status filter in SQL).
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
            ->whereHas('tenant', static fn ($q) => $q->where('status', 'active'))
            ->orderBy('created_at')
            ->get()
            ->map(fn (TenantMembership $m): array => [
                'id' => $m->tenant->id,
                'name' => $m->tenant->name,
                'slug' => $m->tenant->slug,
                'role' => $m->role->value,
            ])
            ->values();
    }

    /**
     * Members of a tenant (management UI). O(M) + eager user — no N+1.
     *
     * @return Collection<int, TenantMembership>
     */
    public function listForTenant(string $tenantId): Collection
    {
        return TenantMembership::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
            ->with('user:id,name,email')
            ->where('tenant_id', $tenantId)
            ->orderBy('created_at')
            ->get();
    }

    public function countActiveOwners(string $tenantId): int
    {
        return TenantMembership::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
            ->where('tenant_id', $tenantId)
            ->where('status', MembershipStatus::Active)
            ->where('role', MembershipRole::Owner)
            ->count();
    }
}
