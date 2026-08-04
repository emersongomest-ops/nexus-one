<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Quality review finding: this route used to resolve TenantPolicy manually instead of going
 * through Gate::authorize() like the rest of the codebase — registered as a named Gate
 * ability now. Also covers the P1 finding (viewPlatformDirectory restricted to platform.super).
 */
final class DirectoryPlatformTest extends TestCase
{
    use RefreshDatabase;

    public function test_platform_super_can_access_platform_directory(): void
    {
        $tenant = Tenant::factory()->create();
        $super = User::factory()->create(['is_platform_super' => true]);
        TenantMembership::factory()->owner()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $super->id,
        ]);

        Sanctum::actingAs($super);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/directory/platform')
            ->assertOk();
    }

    public function test_tenant_owner_who_is_not_platform_super_is_forbidden(): void
    {
        $tenant = Tenant::factory()->create();
        $owner = User::factory()->create(['is_platform_super' => false]);
        TenantMembership::factory()->owner()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $owner->id,
        ]);

        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/directory/platform')
            ->assertForbidden();
    }
}
