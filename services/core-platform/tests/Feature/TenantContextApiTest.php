<?php

declare(strict_types=1);

namespace Tests\Feature;

use Tests\TestCase;

final class TenantContextApiTest extends TestCase
{
    public function test_context_requires_tenant_header(): void
    {
        $this->getJson('/api/v1/context')
            ->assertStatus(400)
            ->assertJsonPath('error', 'TENANT_REQUIRED');
    }

    public function test_context_returns_tenant_when_header_present(): void
    {
        $this->withHeader('X-Tenant-Id', 'tenant_demo')
            ->getJson('/api/v1/context')
            ->assertOk()
            ->assertJsonPath('tenant_id', 'tenant_demo')
            ->assertJsonPath('service', 'core-platform');
    }
}
