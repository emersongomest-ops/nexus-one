<?php

declare(strict_types=1);

namespace App\Support\Billing;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * ADR-NX-040 — best-effort push of plan max_seats to Core after subscribe.
 * Fail-open: subscribe never fails because Core is down.
 */
final class CoreSeatQuotaPusher
{
    /** @var list<string> */
    private const ALLOWED_HOSTS = [
        '127.0.0.1',
        'localhost',
        'core',
        'host.docker.internal',
        'laravel.test',
    ];

    public function push(string $tenantId, int $maxSeats, ?string $correlationId = null): void
    {
        $baseUrl = trim((string) config('nexus.core_url', ''));
        $token = (string) config('nexus.internal_token', '');
        if ($baseUrl === '' || $token === '') {
            return;
        }

        try {
            $url = $this->assertAllowedUrl($baseUrl, '/api/v1/internal/billing/seat-quota');
        } catch (\InvalidArgumentException $e) {
            Log::warning('billing.seat_quota_push_url_rejected', [
                'tenant_id' => $tenantId,
                'error' => $e->getMessage(),
            ]);

            return;
        }

        try {
            $response = Http::timeout(3)
                ->acceptJson()
                ->withHeaders(array_filter([
                    'X-Nexus-Internal-Token' => $token,
                    'X-Correlation-Id' => $correlationId,
                ]))
                ->post($url, [
                    'tenant_id' => $tenantId,
                    'max_seats' => max(1, $maxSeats),
                    'source' => 'billing_subscribe',
                    'correlation_id' => $correlationId,
                ]);

            if (! $response->successful()) {
                Log::warning('billing.seat_quota_push_failed', [
                    'tenant_id' => $tenantId,
                    'status' => $response->status(),
                ]);
            }
        } catch (Throwable $e) {
            Log::warning('billing.seat_quota_push_error', [
                'tenant_id' => $tenantId,
                'error' => $e->getMessage(),
            ]);
        }
    }

    private function assertAllowedUrl(string $baseUrl, string $path): string
    {
        $parts = parse_url($baseUrl);
        if (! is_array($parts) || ! isset($parts['scheme'], $parts['host'])) {
            throw new \InvalidArgumentException('invalid_core_url');
        }
        $scheme = strtolower((string) $parts['scheme']);
        if (! in_array($scheme, ['http', 'https'], true)) {
            throw new \InvalidArgumentException('invalid_core_url_scheme');
        }
        $host = strtolower((string) $parts['host']);
        if (! in_array($host, self::ALLOWED_HOSTS, true)) {
            throw new \InvalidArgumentException('core_url_host_not_allowlisted');
        }

        return rtrim($baseUrl, '/').$path;
    }
}
