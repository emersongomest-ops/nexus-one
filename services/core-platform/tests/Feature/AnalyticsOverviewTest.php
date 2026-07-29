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
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create();
        TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $user->id,
        ]);
        Sanctum::actingAs($user);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/analytics/overview?period=30')
            ->assertOk()
            ->assertJsonPath('source', 'demo_catalog')
            ->assertJsonPath('period_days', 30)
            ->assertJsonStructure([
                'kpis' => ['revenue_minor', 'accounts', 'nps', 'churn_risk', 'touches'],
                'weeks',
                'accounts',
            ]);
    }
}
