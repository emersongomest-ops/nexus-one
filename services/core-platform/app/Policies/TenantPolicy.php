<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\Tenant;
use App\Models\User;
use App\Support\Tenant\TenantMembershipService;

/** ABAC floor: active membership required to view a tenant (RN-AUTH-001 / RN-CORE-005). */
final class TenantPolicy
{
    public function __construct(
        private readonly TenantMembershipService $memberships,
    ) {}

    public function view(User $user, Tenant $tenant): bool
    {
        return $this->memberships->userHasActiveMembership((int) $user->id, $tenant->id);
    }
}
