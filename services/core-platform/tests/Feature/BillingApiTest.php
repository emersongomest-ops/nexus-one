<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\BillingPlan;
use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

final class BillingApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_member_lists_plans_with_integer_money(): void
    {
        $plan = BillingPlan::factory()->starter()->create();
        [$tenant, $user] = $this->seedMember('member');

        Sanctum::actingAs($user);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/billing/plans')
            ->assertOk()
            ->assertJsonFragment([
                'code' => 'starter',
                'price_minor' => 9900,
                'currency' => 'BRL',
            ]);

        $this->assertIsInt($plan->price_minor);
        $this->assertSame(9900, $plan->money()->amount);
    }

    public function test_owner_subscribes_and_records_usage_with_request_id(): void
    {
        $plan = BillingPlan::factory()->pro()->create();
        [$tenant, $owner] = $this->seedMember('owner');

        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/billing/subscription', [
                'plan_id' => $plan->id,
            ])
            ->assertCreated()
            ->assertJsonPath('status', 'active')
            ->assertJsonPath('plan.code', 'pro')
            ->assertJsonPath('plan.price_minor', 29900);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/billing/subscription')
            ->assertOk()
            ->assertJsonPath('plan.code', 'pro');

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/billing/usage', [
                'request_id' => 'req_abc_001',
                'meter' => 'ai.tokens',
                'units' => 42,
            ])
            ->assertCreated()
            ->assertJsonPath('request_id', 'req_abc_001')
            ->assertJsonPath('units', 42);

        $this->assertDatabaseHas('usage_events', [
            'tenant_id' => $tenant->id,
            'request_id' => 'req_abc_001',
            'meter' => 'ai.tokens',
            'units' => 42,
        ]);

        // Idempotent on same request_id + meter
        $this->withHeader('X-Tenant-Id', $tenant->id)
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
        [$tenant, $member] = $this->seedMember('member');

        Sanctum::actingAs($member);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/billing/subscription', [
                'plan_id' => $plan->id,
            ])
            ->assertForbidden();
    }

    /**
     * @return array{0: Tenant, 1: User}
     */
    private function seedMember(string $tenantRole = 'member'): array
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create();

        $factory = TenantMembership::factory()->state([
            'tenant_id' => $tenant->id,
            'user_id' => $user->id,
        ]);

        match ($tenantRole) {
            'owner' => $factory->owner()->create(),
            'admin' => $factory->admin()->create(),
            default => $factory->create(),
        };

        return [$tenant, $user];
    }
}
