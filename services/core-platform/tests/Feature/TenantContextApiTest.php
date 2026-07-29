<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class TenantContextApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_context_requires_tenant_header(): void
    {
        $this->getJson('/api/v1/context')
            ->assertStatus(400)
            ->assertJsonPath('error', 'TENANT_REQUIRED');
    }

    public function test_context_returns_404_when_tenant_missing(): void
    {
        $this->withHeader('X-Tenant-Id', '01AAAAAAAAAAAAAAAAAAAAAAAA')
            ->getJson('/api/v1/context')
            ->assertStatus(404)
            ->assertJsonPath('error', 'TENANT_NOT_FOUND');
    }

    public function test_context_returns_tenant_when_active(): void
    {
        $tenant = Tenant::factory()->create();

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/context')
            ->assertOk()
            ->assertJsonPath('tenant_id', $tenant->id)
            ->assertJsonPath('service', 'core-platform');
    }

    public function test_context_rejects_inactive_tenant(): void
    {
        $tenant = Tenant::factory()->create(['status' => 'suspended']);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/context')
            ->assertStatus(403)
            ->assertJsonPath('error', 'TENANT_INACTIVE');
    }
}
