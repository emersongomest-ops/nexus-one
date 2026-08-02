<?php

declare(strict_types=1);

namespace Tests\Unit\Support\Billing;

use App\Support\Billing\CoreSeatQuotaPusher;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** ADR-NX-040 — Billing → Core seat-quota push. */
final class CoreSeatQuotaPusherTest extends TestCase
{
    public function test_skips_when_core_url_or_token_missing(): void
    {
        config(['nexus.core_url' => '', 'nexus.internal_token' => 'tok']);
        Http::fake();

        (new CoreSeatQuotaPusher)->push('ten-1', 10);

        Http::assertNothingSent();
    }

    public function test_posts_seat_quota_to_core(): void
    {
        config([
            'nexus.core_url' => 'http://127.0.0.1:8001',
            'nexus.internal_token' => 'lab-internal-token',
        ]);

        Http::fake([
            'http://127.0.0.1:8001/api/v1/internal/billing/seat-quota' => Http::response([
                'synced' => true,
            ], 202),
        ]);

        (new CoreSeatQuotaPusher)->push('01TENANTBILLING00000000001', 50, 'corr-1');

        Http::assertSent(function ($request): bool {
            return $request->url() === 'http://127.0.0.1:8001/api/v1/internal/billing/seat-quota'
                && $request->hasHeader('X-Nexus-Internal-Token', 'lab-internal-token')
                && $request['tenant_id'] === '01TENANTBILLING00000000001'
                && $request['max_seats'] === 50
                && $request['source'] === 'billing_subscribe';
        });
    }

    public function test_rejects_non_allowlisted_core_host(): void
    {
        config([
            'nexus.core_url' => 'http://evil.example/steal',
            'nexus.internal_token' => 'lab-internal-token',
        ]);
        Http::fake();

        (new CoreSeatQuotaPusher)->push('ten-1', 10);

        Http::assertNothingSent();
    }

    public function test_fail_open_on_core_5xx(): void
    {
        config([
            'nexus.core_url' => 'http://127.0.0.1:8001',
            'nexus.internal_token' => 'lab-internal-token',
        ]);

        Http::fake([
            'http://127.0.0.1:8001/api/v1/internal/billing/seat-quota' => Http::response(['boom'], 500),
        ]);

        (new CoreSeatQuotaPusher)->push('ten-1', 10);

        Http::assertSentCount(1);
    }
}
