<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use App\Policies\TenantPolicy;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class TenantPolicyTest extends TestCase
{
    use RefreshDatabase;

    public function test_member_can_view_tenant(): void
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create();
        TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $user->id,
        ]);

        $this->assertTrue(
            $this->app->make(TenantPolicy::class)->view($user, $tenant),
        );
    }

    public function test_non_member_cannot_view_tenant(): void
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create();

        $this->assertFalse(
            $this->app->make(TenantPolicy::class)->view($user, $tenant),
        );
    }
}
