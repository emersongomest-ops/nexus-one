<?php

declare(strict_types=1);

namespace App\Support\Privacy;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * ADR-NX-029 — best-effort DSAR erase fan-out to satellites (SSRF allowlist).
 */
final class SatelliteErasureFanout
{
    /** @var list<string> */
    private const ALLOWED_HOSTS = [
        '127.0.0.1',
        'localhost',
        'notification',
        'ai-gateway',
        'ticket-intelligence',
        'billing',
        'customer-experience',
        'knowledge-intelligence',
        'analytics',
        'workflow-engine',
        'host.docker.internal',
    ];

    /**
     * All satellites are targeted. A satellite with no duplicated PII must still answer —
     * being silently absent from the response is what let a partial erasure report itself
     * as complete. Every entry below is one of: ok, error, skipped.
     *
     * @param  array{email?: string, name?: string}  $subject  Pre-anonymization hints (ADR-NX-033).
     * @return array<string, array{status: string, detail?: string|null}>
     */
    public function fanout(int $userId, ?string $correlationId = null, array $subject = []): array
    {
        $token = (string) config('nexus.internal_token', '');
        $targets = [
            'notification' => (string) config('nexus.erasure.notification_url', ''),
            'ai_gateway' => (string) config('nexus.erasure.ai_gateway_url', ''),
            'ticket_intelligence' => (string) config('nexus.erasure.ticket_intelligence_url', ''),
            'billing' => (string) config('nexus.erasure.billing_url', ''),
            'customer_experience' => (string) config('nexus.erasure.customer_experience_url', ''),
            'knowledge_intelligence' => (string) config('nexus.erasure.knowledge_intelligence_url', ''),
            'analytics' => (string) config('nexus.erasure.analytics_url', ''),
            'workflow_engine' => (string) config('nexus.erasure.workflow_engine_url', ''),
        ];

        $payload = array_filter([
            'user_id' => (string) $userId,
            'email' => isset($subject['email']) ? (string) $subject['email'] : null,
            'name' => isset($subject['name']) ? (string) $subject['name'] : null,
        ], static fn ($v) => $v !== null && $v !== '');

        $out = [];
        foreach ($targets as $name => $baseUrl) {
            $baseUrl = trim($baseUrl);
            if ($baseUrl === '') {
                $out[$name] = ['status' => 'skipped', 'detail' => 'url_not_configured'];
                continue;
            }
            if ($token === '') {
                $out[$name] = ['status' => 'skipped', 'detail' => 'internal_token_missing'];
                continue;
            }

            try {
                $url = $this->assertAllowedUrl($baseUrl, '/api/v1/internal/erasure');
            } catch (\InvalidArgumentException $e) {
                $out[$name] = ['status' => 'error', 'detail' => $e->getMessage()];
                continue;
            }

            try {
                $response = Http::timeout(3)
                    ->acceptJson()
                    ->withHeaders(array_filter([
                        'X-Nexus-Internal-Token' => $token,
                        'X-Correlation-Id' => $correlationId,
                    ]))
                    ->post($url, $payload);

                if ($response->successful()) {
                    $out[$name] = ['status' => 'ok', 'detail' => null];
                } else {
                    $out[$name] = [
                        'status' => 'error',
                        'detail' => 'http_'.$response->status(),
                    ];
                }
            } catch (\Throwable $e) {
                Log::warning('dsar.satellite_erasure_failed', [
                    'satellite' => $name,
                    'error' => $e->getMessage(),
                ]);
                $out[$name] = ['status' => 'error', 'detail' => 'transport'];
            }
        }

        return $out;
    }

    /**
     * True only if every targeted satellite confirmed (status "ok"). "skipped" (not
     * configured / no token) and "error" both count as incomplete — the caller must not
     * report the erasure as fully done when any satellite never actually ran it.
     *
     * @param array<string, array{status: string, detail?: string|null}> $satellites
     */
    public function allConfirmed(array $satellites): bool
    {
        foreach ($satellites as $result) {
            if (($result['status'] ?? null) !== 'ok') {
                return false;
            }
        }

        return $satellites !== [];
    }

    private function assertAllowedUrl(string $baseUrl, string $path): string
    {
        $parsed = parse_url($baseUrl);
        if ($parsed === false || ! isset($parsed['scheme'], $parsed['host'])) {
            throw new \InvalidArgumentException('invalid_url');
        }
        $scheme = strtolower((string) $parsed['scheme']);
        if (! in_array($scheme, ['http', 'https'], true)) {
            throw new \InvalidArgumentException('scheme_not_allowed');
        }
        $host = strtolower((string) $parsed['host']);
        if (! in_array($host, self::ALLOWED_HOSTS, true)) {
            throw new \InvalidArgumentException('host_not_allowlisted');
        }

        return rtrim($baseUrl, '/').$path;
    }
}
