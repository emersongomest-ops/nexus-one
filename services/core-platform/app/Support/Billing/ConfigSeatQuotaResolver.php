<?php

declare(strict_types=1);

namespace App\Support\Billing;

final class ConfigSeatQuotaResolver implements SeatQuotaResolver
{
    public function maxSeatsForTenant(string $tenantId): int
    {
        return max(1, (int) config('nexus.max_seats', 10));
    }
}
