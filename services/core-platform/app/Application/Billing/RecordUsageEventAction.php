<?php

declare(strict_types=1);

namespace App\Application\Billing;

use App\Models\UsageEvent;
use Illuminate\Support\Facades\Date;
use InvalidArgumentException;

/**
 * Record meter usage tied to request_id (RN-BILL-002).
 * Unique (tenant, request_id, meter) — idempotent re-post returns existing.
 */
final class RecordUsageEventAction
{
    public function execute(
        string $tenantId,
        string $requestId,
        string $meter,
        int $units,
        ?array $meta = null,
    ): UsageEvent {
        $requestId = trim($requestId);
        if ($requestId === '' || strlen($requestId) > 64) {
            throw new InvalidArgumentException('request_id is required (max 64).');
        }
        if ($units < 1) {
            throw new InvalidArgumentException('units must be >= 1.');
        }

        $existing = UsageEvent::query()
            ->where('tenant_id', $tenantId)
            ->where('request_id', $requestId)
            ->where('meter', $meter)
            ->first();

        if ($existing !== null) {
            return $existing;
        }

        return UsageEvent::query()->create([
            'tenant_id' => $tenantId,
            'request_id' => $requestId,
            'meter' => $meter,
            'units' => $units,
            'meta' => $meta,
            'recorded_at' => Date::now(),
        ]);
    }
}
