<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

final class SanctumAuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_issue_token_with_valid_credentials(): void
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create([
            'email' => 'agent@example.com',
            'password' => 'secret-pass-123',
        ]);
        TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $user->id,
        ]);

        $this->postJson('/api/v1/auth/token', [
            'email' => $user->email,
            'password' => 'secret-pass-123',
            'device_name' => 'phpunit',
        ])
            ->assertOk()
            ->assertJsonStructure(['token', 'token_type', 'default_tenant_id', 'tenants'])
            ->assertJsonPath('token_type', 'Bearer')
            ->assertJsonPath('default_tenant_id', $tenant->id)
            ->assertJsonPath('tenants.0.id', $tenant->id);
    }

    public function test_issue_token_rejects_user_without_membership(): void
    {
        $user = User::factory()->create([
            'email' => 'orphan@example.com',
            'password' => 'secret-pass-123',
        ]);

        $this->postJson('/api/v1/auth/token', [
            'email' => $user->email,
            'password' => 'secret-pass-123',
            'device_name' => 'phpunit',
        ])
            ->assertStatus(403)
            ->assertJsonPath('error', 'MEMBERSHIP_REQUIRED');
    }

    public function test_issue_token_is_rate_limited(): void
    {
        $payload = [
            'email' => 'missing@example.com',
            'password' => 'whatever-pass-123',
            'device_name' => 'phpunit',
        ];

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/v1/auth/token', $payload)->assertStatus(401);
        }

        $this->postJson('/api/v1/auth/token', $payload)->assertStatus(429);
    }

    public function test_issue_token_rejects_invalid_credentials(): void
    {
        User::factory()->create([
            'email' => 'agent@example.com',
            'password' => 'secret-pass-123',
        ]);

        $this->postJson('/api/v1/auth/token', [
            'email' => 'agent@example.com',
            'password' => 'wrong-password',
            'device_name' => 'phpunit',
        ])
            ->assertStatus(401)
            ->assertJsonPath('error', 'INVALID_CREDENTIALS');
    }

    public function test_logout_requires_sanctum_token(): void
    {
        $this->postJson('/api/v1/auth/logout')->assertStatus(401);
    }

    public function test_logout_revokes_current_access_token(): void
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create([
            'email' => 'agent@example.com',
            'password' => 'secret-pass-123',
        ]);
        TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $user->id,
        ]);

        $plain = $user->createToken('phpunit')->plainTextToken;

        $this->withToken($plain)
            ->postJson('/api/v1/auth/logout')
            ->assertOk()
            ->assertJsonPath('message', 'Logged out.');

        $this->assertDatabaseCount('personal_access_tokens', 0);

        // Drop sticky guard from the previous authenticated request.
        $this->app['auth']->forgetGuards();

        $this->withToken($plain)
            ->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/me')
            ->assertStatus(401);
    }

    public function test_me_requires_sanctum_token(): void
    {
        $tenant = Tenant::factory()->create();

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/me')
            ->assertStatus(401);
    }

    public function test_me_with_token_and_membership(): void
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
            ->assertHeader('X-Service', 'core-platform')
            ->assertJsonPath('user_id', $user->id)
            ->assertJsonPath('tenant_id', $tenant->id)
            ->assertJsonPath('email', $user->email)
            ->assertJsonPath('name', $user->name);
    }

    public function test_broadcast_auth_allows_member_on_tenant_presence(): void
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create();
        TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $user->id,
        ]);

        Sanctum::actingAs($user);

        $this->postJson('/api/broadcasting/auth', [
            'channel_name' => 'presence-tenant.'.$tenant->id,
            'socket_id' => '1234.5678',
        ])->assertOk();
    }

    public function test_broadcast_auth_denies_non_member(): void
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create();

        Sanctum::actingAs($user);

        $this->postJson('/api/broadcasting/auth', [
            'channel_name' => 'presence-tenant.'.$tenant->id,
            'socket_id' => '1234.5678',
        ])->assertForbidden();
    }

    public function test_broadcast_auth_allows_member_on_ticket_presence(): void
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create();
        TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $user->id,
        ]);

        Sanctum::actingAs($user);

        $this->postJson('/api/broadcasting/auth', [
            'channel_name' => 'presence-tenant.'.$tenant->id.'.ticket.tic-demo-1',
            'socket_id' => '1234.5678',
        ])->assertOk();
    }

    public function test_broadcast_auth_denies_non_member_on_ticket_presence(): void
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create();

        Sanctum::actingAs($user);

        $this->postJson('/api/broadcasting/auth', [
            'channel_name' => 'presence-tenant.'.$tenant->id.'.ticket.tic-demo-1',
            'socket_id' => '1234.5678',
        ])->assertForbidden();
    }
}
