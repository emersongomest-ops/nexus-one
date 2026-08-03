<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Domain\Shared\MembershipRole;
use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** RN-AUTH-002..005 / ADR-NX-011 — isolation + Super/Admin caps. */
final class PlatformSuperAbacTest extends TestCase
{
    use RefreshDatabase;

    public function test_member_cannot_access_foreign_tenant_me(): void
    {
        $home = Tenant::factory()->create();
        $foreign = Tenant::factory()->create();
        $user = User::factory()->create();
        TenantMembership::factory()->create([
            'tenant_id' => $home->id,
            'user_id' => $user->id,
            'role' => MembershipRole::Member,
        ]);

        Sanctum::actingAs($user);

        $this->withHeader('X-Tenant-Id', $foreign->id)
            ->getJson('/api/v1/me')
            ->assertStatus(403)
            ->assertJsonPath('error', 'MEMBERSHIP_REQUIRED');
    }

    public function test_platform_super_can_access_tenant_without_membership(): void
    {
        $foreign = Tenant::factory()->create();
        $super = User::factory()->platformSuper()->create();

        Sanctum::actingAs($super);

        $this->withHeader('X-Tenant-Id', $foreign->id)
            ->getJson('/api/v1/me')
            ->assertOk()
            ->assertJsonPath('platform_super', true)
            ->assertJsonPath('platform_diagnostics', true)
            ->assertJsonPath('tenant_id', $foreign->id);
    }

    public function test_admin_cannot_assign_owner_role(): void
    {
        $tenant = Tenant::factory()->create();
        $owner = User::factory()->create();
        TenantMembership::factory()->owner()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $owner->id,
        ]);
        $admin = User::factory()->create();
        TenantMembership::factory()->admin()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $admin->id,
        ]);
        $member = User::factory()->create();
        $membership = TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $member->id,
            'role' => MembershipRole::Member,
        ]);

        Sanctum::actingAs($admin);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->patchJson('/api/v1/memberships/'.$membership->id, [
                'role' => 'owner',
            ])
            ->assertStatus(403)
            ->assertJsonPath('error', 'ROLE_CAP_EXCEEDED');
    }

    public function test_admin_cannot_set_platform_super_on_invite(): void
    {
        $tenant = Tenant::factory()->create();
        $owner = User::factory()->create();
        TenantMembership::factory()->owner()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $owner->id,
        ]);
        $admin = User::factory()->create();
        TenantMembership::factory()->admin()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $admin->id,
        ]);

        Sanctum::actingAs($admin);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/memberships', [
                'email' => 'wanna-be-super@example.com',
                'role' => 'member',
                'name' => 'New Hire',
                'cpf' => '111.444.777-35',
                'password' => 'SecretPass1!',
                'password_confirmation' => 'SecretPass1!',
                'is_platform_super' => true,
            ])
            ->assertStatus(403)
            ->assertJsonPath('error', 'ROLE_CAP_EXCEEDED');
    }

    public function test_super_can_include_member_on_foreign_tenant_and_grant_super(): void
    {
        $foreign = Tenant::factory()->create();
        $super = User::factory()->platformSuper()->create();

        Sanctum::actingAs($super);

        $this->withHeader('X-Tenant-Id', $foreign->id)
            ->postJson('/api/v1/memberships', [
                'email' => 'included@example.com',
                'role' => 'admin',
                'name' => 'New Hire',
                'cpf' => '111.444.777-35',
                'password' => 'SecretPass1!',
                'password_confirmation' => 'SecretPass1!',
                'is_platform_super' => true,
            ])
            ->assertCreated()
            ->assertJsonPath('role', 'admin');

        $this->assertDatabaseHas('users', [
            'email' => 'included@example.com',
            'is_platform_super' => 1,
        ]);
    }

    public function test_me_exposes_attributes_for_member(): void
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create();
        TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $user->id,
            'role' => MembershipRole::Member,
        ]);

        Sanctum::actingAs($user);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/me')
            ->assertOk()
            ->assertJsonPath('platform_super', false)
            ->assertJsonPath('platform_diagnostics', false)
            ->assertJsonPath('attributes.platform.super', false)
            ->assertJsonPath('attributes.tenant.role', 'member');
    }
}
