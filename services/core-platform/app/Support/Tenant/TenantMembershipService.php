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
     * Active tenants for a user (login resolution — RN-CORE-005 / RN-AUTH-003).
     * Super: all active tenants (role claim from membership when present, else "super").
     * Time: O(M) memberships or O(T) tenants for super; eager tenant (no N+1).
     *
     * @return Collection<int, array{id: string, name: string, slug: string, role: string}>
     */
    public function activeTenantsForUser(int $userId): Collection
    {
        $user = \App\Models\User::query()->find($userId);
        if ($user !== null && (bool) $user->is_platform_super) {
            $byTenant = TenantMembership::query()
                ->withoutGlobalScope(BelongsToTenantScope::class)
                ->where('user_id', $userId)
                ->where('status', MembershipStatus::Active)
                ->get()
                ->keyBy('tenant_id');

            return \App\Models\Tenant::query()
                ->where('status', 'active')
                ->orderBy('name')
                ->get(['id', 'name', 'slug'])
                ->map(static function ($tenant) use ($byTenant): array {
                    $membership = $byTenant->get($tenant->id);

                    return [
                        'id' => $tenant->id,
                        'name' => $tenant->name,
                        'slug' => $tenant->slug,
                        'role' => $membership?->role->value ?? 'super',
                    ];
                })
                ->values();
        }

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

    /** Hard ceiling regardless of what a caller asks for — never a truly unbounded get(). */
    public const MAX_PAGE_SIZE = 500;
    public const DEFAULT_PAGE_SIZE = 200;

    /**
     * Members of a tenant (management UI). O(limit) + eager user — no N+1.
     * Quality review finding: this used to be a plain get() with no limit at all; fine at lab
     * scale, a real problem once a tenant's membership count grows. $limit/$offset let a
     * caller page through; the ceiling above caps it even if they ask for more.
     *
     * @return Collection<int, TenantMembership>
     */
    public function listForTenant(string $tenantId, ?int $limit = null, int $offset = 0): Collection
    {
        return TenantMembership::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
            ->with([
                'user:id,name,email,job_title',
                'permissionProfile:id,name',
            ])
            ->where('tenant_id', $tenantId)
            ->orderBy('created_at')
            ->offset(max(0, $offset))
            ->limit($this->clampLimit($limit))
            ->get();
    }

    /**
     * Active members for chat directory (any tenant member). O(limit) + eager user.
     *
     * @return Collection<int, TenantMembership>
     */
    public function listActiveDirectoryForTenant(string $tenantId, ?int $limit = null, int $offset = 0): Collection
    {
        return TenantMembership::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
            ->with('user:id,name,email')
            ->where('tenant_id', $tenantId)
            ->where('status', MembershipStatus::Active)
            ->orderBy('created_at')
            ->offset(max(0, $offset))
            ->limit($this->clampLimit($limit))
            ->get();
    }

    private function clampLimit(?int $limit): int
    {
        if ($limit === null || $limit < 1) {
            return self::DEFAULT_PAGE_SIZE;
        }

        return min($limit, self::MAX_PAGE_SIZE);
    }

    /**
     * Platform-wide active memberships (super chat). O(limit), capped like the tenant-scoped
     * listers above — this is the one most likely to grow unbounded since it spans every
     * tenant on the platform, not just one.
     *
     * @return Collection<int, array{user_id: int, email: string|null, name: string|null, tenant_id: string, tenant_name: string|null, role: string}>
     */
    public function listPlatformDirectory(?int $limit = null, int $offset = 0): Collection
    {
        return TenantMembership::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
            ->with(['user:id,name,email', 'tenant:id,name'])
            ->where('status', MembershipStatus::Active)
            ->orderBy('tenant_id')
            ->orderBy('created_at')
            ->offset(max(0, $offset))
            ->limit($this->clampLimit($limit))
            ->get()
            ->map(static function (TenantMembership $m): array {
                $user = $m->user;

                return [
                    'user_id' => (int) $m->user_id,
                    'email' => $user?->email,
                    'name' => $user?->name,
                    'tenant_id' => $m->tenant_id,
                    'tenant_name' => $m->tenant?->name,
                    'role' => $m->role->value,
                    'tags' => \App\Domain\Shared\ChatTag::sanitize(
                        is_array($m->tags) ? $m->tags : [],
                    ),
                    'attrs' => [
                        'platform_super' => (bool) ($user?->is_platform_super ?? false),
                        'diagnostics' => (bool) ($user?->platform_diagnostics ?? false),
                    ],
                ];
            })
            ->values();
    }

    public function userIsActiveOwnerSomewhere(int $userId): bool
    {
        return TenantMembership::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
            ->where('user_id', $userId)
            ->where('status', MembershipStatus::Active)
            ->where('role', MembershipRole::Owner)
            ->exists();
    }

    public function userIsActiveOwnerOrAdminSomewhere(int $userId): bool
    {
        return TenantMembership::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
            ->where('user_id', $userId)
            ->where('status', MembershipStatus::Active)
            ->whereIn('role', [MembershipRole::Owner, MembershipRole::Admin])
            ->exists();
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

    /**
     * RN request: "sempre que um chamado for aberto, todos que têm como área o mesmo que o
     * chamado devem ser notificados". `tags` (ChatTag — support/billing/ops/vip/engineering)
     * is the only existing "which area does this user work in" concept, so a ticket's `team`
     * is matched against it. Active memberships only — suspended/invited users don't work
     * tickets. O(M) with a tenant+status index; JSON containment beyond that is DB-level.
     *
     * @return list<int>
     */
    public function activeUserIdsWithTag(string $tenantId, string $tag): array
    {
        return TenantMembership::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
            ->where('tenant_id', $tenantId)
            ->where('status', MembershipStatus::Active)
            ->whereJsonContains('tags', $tag)
            ->pluck('user_id')
            ->map(static fn ($id) => (int) $id)
            ->values()
            ->all();
    }

    /**
     * Security review finding (P1 #5): the plain count() above is a classic check-then-act
     * race — two concurrent "demote/revoke the owner" requests can both read "2 owners left"
     * and both proceed, leaving zero. `lockForUpdate()` takes a row lock on every active-owner
     * membership of this tenant; a second transaction calling this same method for the same
     * tenant blocks until the first COMMITs, so it sees the post-demotion count and correctly
     * refuses. Callers MUST run this inside DB::transaction(...) — a lock taken outside a
     * transaction is released immediately and provides no protection.
     */
    public function countActiveOwnersForUpdate(string $tenantId): int
    {
        return TenantMembership::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
            ->where('tenant_id', $tenantId)
            ->where('status', MembershipStatus::Active)
            ->where('role', MembershipRole::Owner)
            ->lockForUpdate()
            ->count();
    }
}
