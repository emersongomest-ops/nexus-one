<?php

declare(strict_types=1);

namespace Tests\Unit\Support\Billing;

use App\Support\Billing\BillingSeatQuotaResolver;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * ADR-NX-012 / ADR-NX-040 — the seat limit that gets enforced must come from the tenant's actually
 * subscribed Billing plan, not a flat lab config number (product/security review finding).
 */
final class BillingSeatQuotaResolverTest extends TestCase
{
    use RefreshDatabase;

    private function resolver(?string $bearer = 'Bearer test-token'): BillingSeatQuotaResolver
    {
        $request = Request::create('/api/v1/memberships', 'POST');
        if ($bearer !== null) {
            $request->headers->set('Authorization', $bearer);
        }

        return new BillingSeatQuotaResolver($request);
    }

    public function test_uses_billing_plan_max_seats_when_available(): void
    {
        config(['nexus.billing_url' => 'http://127.0.0.1:8007', 'nexus.max_seats' => 10]);

        Http::fake([
            'http://127.0.0.1:8007/api/v1/billing/subscription' => Http::response([
                'id' => 'sub_1',
                'status' => 'active',
                'plan' => ['code' => 'pro', 'max_seats' => 50],
            ], 200),
        ]);

        $this->assertSame(50, $this->resolver()->maxSeatsForTenant('01TENANT000000000000000000'));

        Http::assertSent(function ($request): bool {
            return $request->url() === 'http://127.0.0.1:8007/api/v1/billing/subscription'
                && $request->hasHeader('Authorization', 'Bearer test-token')
                && $request->hasHeader('X-Tenant-Id', '01TENANT000000000000000000');
        });
    }

    public function test_falls_back_to_config_when_billing_url_not_configured(): void
    {
        config(['nexus.billing_url' => '', 'nexus.max_seats' => 7]);

        $this->assertSame(7, $this->resolver()->maxSeatsForTenant('t1'));
    }

    public function test_falls_back_to_config_when_request_has_no_bearer_token(): void
    {
        config(['nexus.billing_url' => 'http://127.0.0.1:8007', 'nexus.max_seats' => 7]);

        $this->assertSame(7, $this->resolver(null)->maxSeatsForTenant('t1'));
    }

    public function test_falls_back_to_config_when_tenant_has_no_subscription_yet(): void
    {
        config(['nexus.billing_url' => 'http://127.0.0.1:8007', 'nexus.max_seats' => 7]);

        Http::fake([
            'http://127.0.0.1:8007/api/v1/billing/subscription' => Http::response(
                ['message' => 'not found', 'error' => 'SUBSCRIPTION_NOT_FOUND'],
                404,
            ),
        ]);

        $this->assertSame(7, $this->resolver()->maxSeatsForTenant('t1'));
    }

    public function test_falls_back_to_config_when_billing_unreachable(): void
    {
        config(['nexus.billing_url' => 'http://127.0.0.1:8007', 'nexus.max_seats' => 7]);

        Http::fake(function (): void {
            throw new ConnectionException('Connection refused.');
        });

        $this->assertSame(7, $this->resolver()->maxSeatsForTenant('t1'));
    }

    public function test_falls_back_to_config_when_response_missing_max_seats(): void
    {
        config(['nexus.billing_url' => 'http://127.0.0.1:8007', 'nexus.max_seats' => 7]);

        Http::fake([
            'http://127.0.0.1:8007/api/v1/billing/subscription' => Http::response([
                'id' => 'sub_1',
                'status' => 'active',
                'plan' => null,
            ], 200),
        ]);

        $this->assertSame(7, $this->resolver()->maxSeatsForTenant('t1'));
    }

    public function test_falls_back_to_config_on_5xx(): void
    {
        config(['nexus.billing_url' => 'http://127.0.0.1:8007', 'nexus.max_seats' => 7]);

        Http::fake([
            'http://127.0.0.1:8007/api/v1/billing/subscription' => Http::response(
                ['message' => 'boom'],
                500,
            ),
        ]);

        $this->assertSame(7, $this->resolver()->maxSeatsForTenant('t1'));
    }

    public function test_writes_cache_on_successful_billing_lookup(): void
    {
        config(['nexus.billing_url' => 'http://127.0.0.1:8007', 'nexus.max_seats' => 10]);

        Http::fake([
            'http://127.0.0.1:8007/api/v1/billing/subscription' => Http::response([
                'id' => 'sub_1',
                'status' => 'active',
                'plan' => ['code' => 'pro', 'max_seats' => 50],
            ], 200),
        ]);

        $this->assertSame(50, $this->resolver()->maxSeatsForTenant('01TENANTCACHE0000000000001'));

        $this->assertDatabaseHas('tenant_seat_quotas', [
            'tenant_id' => '01TENANTCACHE0000000000001',
            'max_seats' => 50,
            'source' => 'billing_pull',
        ]);
    }

    public function test_uses_cache_when_billing_unreachable(): void
    {
        config(['nexus.billing_url' => 'http://127.0.0.1:8007', 'nexus.max_seats' => 7]);

        \App\Models\TenantSeatQuota::query()->create([
            'tenant_id' => '01TENANTCACHE0000000000002',
            'max_seats' => 33,
            'source' => 'billing_push',
            'synced_at' => now(),
        ]);

        Http::fake(function (): void {
            throw new ConnectionException('Connection refused.');
        });

        $this->assertSame(33, $this->resolver()->maxSeatsForTenant('01TENANTCACHE0000000000002'));
    }
}
