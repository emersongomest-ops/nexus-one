<?php

declare(strict_types=1);

namespace App\Support\Org;

use App\Models\Concerns\BelongsToTenantScope;
use App\Models\TenantMembership;
use App\Domain\Shared\MembershipStatus;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

final class TenantMemberIds
{
    /**
     * @param  list<int|string>  $userIds
     * @return list<int>
     */
    public function assertActiveMembers(string $tenantId, array $userIds): array
    {
        $normalized = array_values(array_unique(array_map(static fn ($id) => (int) $id, $userIds)));
        if ($normalized === []) {
            return [];
        }

        /** @var Collection<int, int> $active */
        $active = TenantMembership::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
            ->where('tenant_id', $tenantId)
            ->where('status', MembershipStatus::Active)
            ->whereIn('user_id', $normalized)
            ->pluck('user_id')
            ->map(static fn ($id) => (int) $id);

        $missing = array_values(array_diff($normalized, $active->all()));
        if ($missing !== []) {
            throw ValidationException::withMessages([
                'user_ids' => ['All user_ids must be active members of the current tenant.'],
            ]);
        }

        return $normalized;
    }
}
