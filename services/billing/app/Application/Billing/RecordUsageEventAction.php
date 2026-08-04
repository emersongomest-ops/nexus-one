<?php

declare(strict_types=1);

namespace App\Application\Billing;

use App\Models\UsageEvent;
use Illuminate\Database\QueryException;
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

        // Security review finding (P1 #5): the whole point of this unique constraint is
        // idempotent re-posts, but two concurrent posts of the SAME request_id used to race
        // right past that guarantee — both see "no existing row" and both insert; the loser
        // got an uncaught 500 from the constraint instead of the existing row it asked for.
        // That defeats idempotency exactly when it matters (client retries after a timeout).
        try {
            return UsageEvent::query()->create([
                'tenant_id' => $tenantId,
                'request_id' => $requestId,
                'meter' => $meter,
                'units' => $units,
                'meta' => $meta,
                'recorded_at' => Date::now(),
            ]);
        } catch (QueryException $e) {
            if ((string) $e->getCode() !== '23000') {
                throw $e;
            }

            return UsageEvent::query()
                ->where('tenant_id', $tenantId)
                ->where('request_id', $requestId)
                ->where('meter', $meter)
                ->firstOrFail();
        }
    }
}
