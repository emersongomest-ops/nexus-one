<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use App\Support\Tenant\TenantMembershipService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

final class TenantMembershipTest extends TestCase
{
    use RefreshDatabase;

    public function test_service_detects_active_membership(): void
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create();
        TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $user->id,
        ]);

        $service = app(TenantMembershipService::class);

        $this->assertTrue($service->userHasActiveMembership((int) $user->id, $tenant->id));
    }

    public function test_service_rejects_suspended_membership(): void
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create();
        TenantMembership::factory()->suspended()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $user->id,
        ]);

        $service = app(TenantMembershipService::class);

        $this->assertFalse($service->userHasActiveMembership((int) $user->id, $tenant->id));
    }

    public function test_me_requires_authentication(): void
    {
        $tenant = Tenant::factory()->create();

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/me')
            ->assertStatus(401);
    }

    public function test_me_requires_active_membership(): void
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create();

        Sanctum::actingAs($user);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/me')
            ->assertStatus(403)
            ->assertJsonPath('error', 'MEMBERSHIP_REQUIRED');
    }

    public function test_me_returns_user_when_membership_active(): void
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create();
        TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $user->id,
        ]);

        Sanctum::actingAs($user);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/me')
            ->assertOk()
            ->assertJsonPath('tenant_id', $tenant->id)
            ->assertJsonPath('user_id', $user->id);
    }
}
