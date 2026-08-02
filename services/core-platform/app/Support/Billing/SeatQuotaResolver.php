<?php

declare(strict_types=1);

namespace App\Support\Billing;

/**
 * Resolves max active seats for a tenant (ADR-NX-012 / ADR-NX-040).
 * Lab: Billing GET + tenant_seat_quotas cache; config nexus.max_seats last resort.
 */
interface SeatQuotaResolver
{
    public function maxSeatsForTenant(string $tenantId): int;
}
