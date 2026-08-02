<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\BillingPlan;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

final class BillingApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_member_lists_plans_with_integer_money(): void
    {
        $plan = BillingPlan::factory()->starter()->create();

        $this->withHeaders($this->ssoHeaders('member'))
            ->getJson('/api/v1/billing/plans')
            ->assertOk()
            ->assertJsonFragment([
                'code' => 'starter',
                'price_minor' => 9900,
                'currency' => 'BRL',
                'max_seats' => 5,
            ])
            ->assertJsonPath('data.0.features.crm', true);

        $this->assertIsInt($plan->price_minor);
        $this->assertSame(9900, $plan->money()->amount);
        $this->assertSame(5, $plan->max_seats);
    }

    public function test_owner_subscribes_and_records_usage_with_request_id(): void
    {
        $plan = BillingPlan::factory()->pro()->create();

        Http::fake([
            'http://127.0.0.1:8001/api/v1/internal/billing/seat-quota' => Http::response(['synced' => true], 202),
        ]);
        config([
            'nexus.core_url' => 'http://127.0.0.1:8001',
            'nexus.internal_token' => 'lab-internal-token',
        ]);

        $this->withHeaders($this->ssoHeaders('owner'))
            ->postJson('/api/v1/billing/subscription', [
                'plan_id' => $plan->id,
            ])
            ->assertCreated()
            ->assertJsonPath('status', 'active')
            ->assertJsonPath('plan.code', 'pro')
            ->assertJsonPath('plan.price_minor', 29900);

        Http::assertSent(function ($request) use ($plan): bool {
            return str_contains($request->url(), '/api/v1/internal/billing/seat-quota')
                && $request['tenant_id'] === '01TENANTBILLING00000000001'
                && $request['max_seats'] === $plan->max_seats;
        });

        $this->withHeaders($this->ssoHeaders('owner'))
            ->getJson('/api/v1/billing/subscription')
            ->assertOk()
            ->assertJsonPath('plan.code', 'pro');

        $this->withHeaders($this->ssoHeaders('owner'))
            ->postJson('/api/v1/billing/usage', [
                'request_id' => 'req_abc_001',
                'meter' => 'ai.tokens',
                'units' => 42,
            ])
            ->assertCreated()
            ->assertJsonPath('request_id', 'req_abc_001')
            ->assertJsonPath('units', 42);

        $this->assertDatabaseHas('usage_events', [
            'tenant_id' => '01TENANTBILLING00000000001',
            'request_id' => 'req_abc_001',
            'meter' => 'ai.tokens',
            'units' => 42,
        ]);

        $this->withHeaders($this->ssoHeaders('owner'))
            ->postJson('/api/v1/billing/usage', [
                'request_id' => 'req_abc_001',
                'meter' => 'ai.tokens',
                'units' => 99,
            ])
            ->assertCreated()
            ->assertJsonPath('units', 42);
    }

    public function test_member_cannot_subscribe(): void
    {
        $plan = BillingPlan::factory()->create();

        $this->withHeaders($this->ssoHeaders('member'))
            ->postJson('/api/v1/billing/subscription', [
                'plan_id' => $plan->id,
            ])
            ->assertForbidden();
    }

    public function test_same_bearer_required_no_service_login(): void
    {
        $this->getJson('/api/v1/billing/plans')
            ->assertUnauthorized()
            ->assertJsonPath('error', 'UNAUTHENTICATED');
    }

    public function test_propagates_correlation_id(): void
    {
        BillingPlan::factory()->starter()->create();

        $this->withHeaders($this->ssoHeaders('member', 'corr-bill-1'))
            ->getJson('/api/v1/billing/plans')
            ->assertOk()
            ->assertHeader('X-Correlation-Id', 'corr-bill-1')
            ->assertHeader('X-Service', 'billing');
    }

    public function test_subscription_isolated_by_tenant(): void
    {
        $plan = BillingPlan::factory()->pro()->create();

        $this->withHeaders($this->ssoHeaders('owner'))
            ->postJson('/api/v1/billing/subscription', [
                'plan_id' => $plan->id,
            ])
            ->assertCreated();

        $otherTenant = array_merge($this->ssoHeaders('owner'), [
            'X-Tenant-Id' => '01TENANTOTHER0000000000001',
        ]);

        $this->withHeaders($otherTenant)
            ->getJson('/api/v1/billing/subscription')
            ->assertNotFound()
            ->assertJsonPath('error', 'SUBSCRIPTION_NOT_FOUND');
    }

    /**
     * @return array<string, string>
     */
    private function ssoHeaders(string $role, string $correlationId = 'corr-test'): array
    {
        return [
            'Authorization' => 'Bearer core-issued-token',
            'X-Tenant-Id' => '01TENANTBILLING00000000001',
            'X-User-Id' => '7',
            'X-Tenant-Role' => $role,
            'X-Correlation-Id' => $correlationId,
        ];
    }
}
