<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class AuthSoapSkeletonTest extends TestCase
{
    use RefreshDatabase;

    public function test_wsdl_skeleton_is_public(): void
    {
        $this->get('/soap/auth?wsdl')
            ->assertOk()
            ->assertHeader('Content-Type', 'text/xml; charset=utf-8')
            ->assertSee('NexusAuthService', false);
    }

    public function test_soap_adapter_issues_token_via_same_action(): void
    {
        $user = User::factory()->create([
            'email' => 'soap@example.com',
            'password' => 'secret-pass-123',
        ]);
        $tenant = Tenant::factory()->create();
        TenantMembership::factory()->owner()->create([
            'user_id' => $user->id,
            'tenant_id' => $tenant->id,
        ]);

        $this->postJson('/soap/auth', [
            'email' => 'soap@example.com',
            'password' => 'secret-pass-123',
            'device_name' => 'soap-test',
        ])
            ->assertOk()
            ->assertJsonPath('ok', true)
            ->assertJsonPath('default_tenant_id', $tenant->id)
            ->assertJsonStructure(['token', 'token_type']);
    }

    public function test_soap_adapter_rejects_invalid_credentials(): void
    {
        $this->postJson('/soap/auth', [
            'email' => 'missing@example.com',
            'password' => 'whatever-pass-123',
        ])
            ->assertStatus(401)
            ->assertJsonPath('ok', false)
            ->assertJsonPath('error', 'INVALID_CREDENTIALS');
    }
}
