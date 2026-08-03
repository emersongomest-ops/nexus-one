<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** ENV-01 — platform.super CRUD for environments (tenants). */
final class TenantCrudTest extends TestCase
{
    use RefreshDatabase;

    public function test_non_super_cannot_list_or_create_tenants(): void
    {
        $tenant = Tenant::factory()->create();
        $owner = User::factory()->create();
        TenantMembership::factory()->owner()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $owner->id,
        ]);

        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/tenants')
            ->assertForbidden();

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/tenants', [
                'name' => 'Shadow Co',
                'slug' => 'shadow-co',
            ])
            ->assertForbidden();
    }

    public function test_platform_super_creates_lists_updates_and_archives(): void
    {
        $home = Tenant::factory()->create(['slug' => 'home-lab']);
        $super = User::factory()->platformSuper()->create();
        Sanctum::actingAs($super);

        $created = $this->withHeader('X-Tenant-Id', $home->id)
            ->postJson('/api/v1/tenants', [
                'name' => 'Acme Ops',
                'slug' => 'acme-ops',
                'plan_code' => 'growth',
                'seat_quota' => 25,
            ])
            ->assertCreated()
            ->assertJsonPath('name', 'Acme Ops')
            ->assertJsonPath('slug', 'acme-ops')
            ->assertJsonPath('plan_code', 'growth')
            ->assertJsonPath('seat_quota', 25)
            ->json();

        $id = $created['id'];

        $this->withHeader('X-Tenant-Id', $home->id)
            ->getJson('/api/v1/tenants')
            ->assertOk()
            ->assertJsonFragment(['slug' => 'acme-ops']);

        $this->withHeader('X-Tenant-Id', $home->id)
            ->patchJson('/api/v1/tenants/'.$id, [
                'name' => 'Acme Operations',
                'status' => 'suspended',
            ])
            ->assertOk()
            ->assertJsonPath('name', 'Acme Operations')
            ->assertJsonPath('status', 'suspended');

        $this->withHeader('X-Tenant-Id', $home->id)
            ->deleteJson('/api/v1/tenants/'.$id)
            ->assertOk()
            ->assertJsonPath('status', 'archived');

        $this->assertDatabaseHas('tenants', [
            'id' => $id,
            'status' => 'archived',
        ]);
    }
}
