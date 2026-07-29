<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class DatabaseSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_database_seeder_creates_demo_login_with_active_membership(): void
    {
        $this->seed();

        $tenant = Tenant::query()->where('slug', 'nexus-demo')->firstOrFail();
        $partner = Tenant::query()->where('slug', 'nexus-partner')->firstOrFail();

        $this->assertDatabaseCount('tenants', 2);
        $this->assertDatabaseHas('users', ['email' => 'demo@nexus.local']);

        $this->postJson('/api/v1/auth/token', [
            'email' => 'demo@nexus.local',
            'password' => 'demo123456',
            'device_name' => 'phpunit',
        ])
            ->assertOk()
            ->assertJsonPath('default_tenant_id', $tenant->id)
            ->assertJsonPath('tenants.0.slug', 'nexus-demo')
            ->assertJsonPath('tenants.0.role', 'owner')
            ->assertJsonPath('tenants.1.id', $partner->id)
            ->assertJsonPath('tenants.1.slug', 'nexus-partner')
            ->assertJsonPath('tenants.1.role', 'admin');
    }
}
