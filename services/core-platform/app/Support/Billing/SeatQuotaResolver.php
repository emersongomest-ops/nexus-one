<?php

declare(strict_types=1);

namespace App\Support\Billing;

/**
 * Resolves max active seats for a tenant (ADR-NX-012).
 * Lab default: config nexus.max_seats. Billing HTTP sync = residual.
 */
interface SeatQuotaResolver
{
    public function maxSeatsForTenant(string $tenantId): int;
}
