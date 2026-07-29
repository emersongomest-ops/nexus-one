<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

final class AnalyticsOverviewTest extends TestCase
{
    use RefreshDatabase;

    public function test_overview_requires_authentication(): void
    {
        $tenant = Tenant::factory()->create();

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/analytics/overview')
            ->assertStatus(401);
    }

    public function test_overview_requires_tenant_header(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->getJson('/api/v1/analytics/overview')
            ->assertStatus(400)
            ->assertJsonPath('error', 'TENANT_REQUIRED');
    }

    public function test_overview_requires_membership(): void
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/analytics/overview')
            ->assertStatus(403)
            ->assertJsonPath('error', 'MEMBERSHIP_REQUIRED');
    }

    public function test_overview_returns_demo_catalog_for_member(): void
    {
        $response = $this->actingAsMember()
            ->getJson('/api/v1/analytics/overview?period=30')
            ->assertOk()
            ->assertJsonPath('source', 'demo_catalog')
            ->assertJsonPath('period_days', 30)
            ->assertJsonStructure([
                'kpis' => ['revenue_minor', 'accounts', 'nps', 'churn_risk', 'touches'],
                'weeks',
                'accounts',
                'live' => ['open_tickets', 'has_subscription'],
            ]);

        $this->assertCount(4, $response->json('weeks'));
        $this->assertCount(8, $response->json('accounts'));
        $this->assertSame(52, $response->json('kpis.nps'));
        $this->assertIsInt($response->json('kpis.revenue_minor'));
        $this->assertIsInt($response->json('accounts.0.mrr_minor'));
        $this->assertSame(0, $response->json('live.open_tickets'));
        $this->assertFalse($response->json('live.has_subscription'));
    }

    public function test_overview_period_seven_days(): void
    {
        $response = $this->actingAsMember()
            ->getJson('/api/v1/analytics/overview?period=7')
            ->assertOk()
            ->assertJsonPath('period_days', 7)
            ->assertJsonPath('kpis.nps', 48);

        $this->assertCount(1, $response->json('weeks'));
    }

    public function test_overview_period_ninety_days(): void
    {
        $response = $this->actingAsMember()
            ->getJson('/api/v1/analytics/overview?period=90')
            ->assertOk()
            ->assertJsonPath('period_days', 90)
            ->assertJsonPath('kpis.nps', 55);

        $this->assertCount(12, $response->json('weeks'));
    }

    public function test_overview_invalid_period_defaults_to_thirty(): void
    {
        $this->actingAsMember()
            ->getJson('/api/v1/analytics/overview?period=15')
            ->assertOk()
            ->assertJsonPath('period_days', 30);
    }

    /**
     * @return $this
     */
    private function actingAsMember(): self
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create();
        TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $user->id,
        ]);
        Sanctum::actingAs($user);

        return $this->withHeader('X-Tenant-Id', $tenant->id);
    }
}
