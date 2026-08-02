<?php

declare(strict_types=1);

namespace App\Support\Billing;

use App\Models\TenantSeatQuota;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * ADR-NX-012 / ADR-NX-040 — resolves max active seats from the tenant's subscribed Billing
 * plan. On successful Billing GET, upserts `tenant_seat_quotas`. On Billing failure, prefers
 * the last synced cache before the flat config fallback.
 */
final class BillingSeatQuotaResolver implements SeatQuotaResolver
{
    public function __construct(private readonly Request $request) {}

    public function maxSeatsForTenant(string $tenantId): int
    {
        $fallback = max(1, (int) config('nexus.max_seats', 10));
        $baseUrl = trim((string) config('nexus.billing_url', ''));
        if ($baseUrl === '') {
            return $this->cachedOrFallback($tenantId, $fallback);
        }

        $auth = $this->request->header('Authorization');
        if (! is_string($auth) || trim($auth) === '') {
            Log::warning('billing.seat_quota_no_bearer_token', ['tenant_id' => $tenantId]);

            return $this->cachedOrFallback($tenantId, $fallback);
        }

        try {
            $response = Http::timeout(3)
                ->acceptJson()
                ->withHeaders(array_filter([
                    'Authorization' => $auth,
                    'X-Tenant-Id' => $tenantId,
                    'X-Correlation-Id' => $this->request->header('X-Correlation-Id'),
                ]))
                ->get(rtrim($baseUrl, '/').'/api/v1/billing/subscription');

            if ($response->status() === 404) {
                return $this->cachedOrFallback($tenantId, $fallback);
            }

            if (! $response->successful()) {
                Log::warning('billing.seat_quota_lookup_failed', [
                    'tenant_id' => $tenantId,
                    'status' => $response->status(),
                ]);

                return $this->cachedOrFallback($tenantId, $fallback);
            }

            $maxSeats = $response->json('plan.max_seats');
            if (! is_numeric($maxSeats)) {
                Log::warning('billing.seat_quota_missing_max_seats', ['tenant_id' => $tenantId]);

                return $this->cachedOrFallback($tenantId, $fallback);
            }

            $resolved = max(1, (int) $maxSeats);
            $this->remember($tenantId, $resolved, 'billing_pull');

            return $resolved;
        } catch (Throwable $e) {
            Log::warning('billing.seat_quota_lookup_error', [
                'tenant_id' => $tenantId,
                'error' => $e->getMessage(),
            ]);

            return $this->cachedOrFallback($tenantId, $fallback);
        }
    }

    private function cachedOrFallback(string $tenantId, int $fallback): int
    {
        $row = TenantSeatQuota::query()->find($tenantId);
        if ($row !== null && $row->max_seats >= 1) {
            return (int) $row->max_seats;
        }

        return $fallback;
    }

    private function remember(string $tenantId, int $maxSeats, string $source): void
    {
        try {
            TenantSeatQuota::query()->updateOrCreate(
                ['tenant_id' => $tenantId],
                [
                    'max_seats' => $maxSeats,
                    'source' => $source,
                    'synced_at' => Date::now(),
                ],
            );
        } catch (Throwable $e) {
            Log::warning('billing.seat_quota_cache_write_failed', [
                'tenant_id' => $tenantId,
                'error' => $e->getMessage(),
            ]);
        }
    }
}
