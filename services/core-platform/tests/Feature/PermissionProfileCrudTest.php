<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Domain\Shared\PermissionCapability;
use App\Models\PermissionProfile;
use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * RN request: tela de permissões/perfis. Só platform.super pode dar "permissão full do
 * sistema" (grants_platform_super) ou criar um perfil cross-tenant; admin de tenant só
 * gerencia perfis do próprio tenant; perfis acima do nível do admin ficam ocultos, a menos
 * que marcados visible_to_client.
 */
final class PermissionProfileCrudTest extends TestCase
{
    use RefreshDatabase;

    public function test_owner_creates_tenant_scoped_profile(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/permission-profiles', [
                'name' => 'Suporte N1',
                'scope' => 'tenant',
                'capabilities' => [PermissionCapability::TicketsManage->value],
            ])
            ->assertCreated()
            ->assertJsonPath('name', 'Suporte N1')
            ->assertJsonPath('scope', 'tenant')
            ->assertJsonPath('grants_platform_super', false)
            ->assertJsonPath('tenant_ids.0', $tenant->id);
    }

    public function test_owner_cannot_grant_platform_super(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/permission-profiles', [
                'name' => 'Fake super',
                'scope' => 'tenant',
                'capabilities' => [PermissionCapability::TicketsManage->value],
                'grants_platform_super' => true,
            ])
            ->assertStatus(403)
            ->assertJsonPath('error', 'PLATFORM_SUPER_GRANT_FORBIDDEN');
    }

    public function test_owner_cannot_create_platform_scope_profile(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/permission-profiles', [
                'name' => 'Cross tenant attempt',
                'scope' => 'platform',
                'capabilities' => [PermissionCapability::TicketsManage->value],
            ])
            ->assertStatus(403)
            ->assertJsonPath('error', 'PLATFORM_SUPER_GRANT_FORBIDDEN');
    }

    public function test_member_cannot_open_permissions_screen(): void
    {
        [$tenant] = $this->seedOwnerTenant();
        $member = User::factory()->create();
        TenantMembership::factory()->create(['tenant_id' => $tenant->id, 'user_id' => $member->id]);

        Sanctum::actingAs($member);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/permission-profiles')
            ->assertForbidden();
    }

    /**
     * R6 follow-up (B3 R5-01 self-escalation gap): an owner/admin whose OWN active membership
     * has a permission_profile assigned that does not list `permissions.manage` must lose
     * access to the Permissions screen entirely — otherwise they could reopen it and grant
     * themselves a broader profile, undoing every other capability restriction.
     */
    public function test_owner_with_restricted_profile_lacking_permissions_manage_cannot_open_permissions_screen(): void
    {
        $tenant = Tenant::factory()->create();
        $owner = User::factory()->create();
        $profile = PermissionProfile::factory()->create([
            'owner_tenant_id' => $tenant->id,
            'capabilities' => [PermissionCapability::TicketsManage->value],
        ]);
        TenantMembership::factory()->owner()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $owner->id,
            'permission_profile_id' => $profile->id,
        ]);

        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/permission-profiles')
            ->assertForbidden();
    }

    public function test_owner_with_profile_including_permissions_manage_can_open_permissions_screen(): void
    {
        $tenant = Tenant::factory()->create();
        $owner = User::factory()->create();
        $profile = PermissionProfile::factory()->create([
            'owner_tenant_id' => $tenant->id,
            'capabilities' => [PermissionCapability::PermissionsManage->value],
        ]);
        TenantMembership::factory()->owner()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $owner->id,
            'permission_profile_id' => $profile->id,
        ]);

        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/permission-profiles')
            ->assertOk();
    }

    public function test_super_creates_platform_profile_scoped_to_chosen_tenants_with_platform_super_grant(): void
    {
        [$tenantA] = $this->seedOwnerTenant();
        $tenantB = Tenant::factory()->create();
        $super = User::factory()->create(['is_platform_super' => true]);
        TenantMembership::factory()->owner()->create(['tenant_id' => $tenantA->id, 'user_id' => $super->id]);

        Sanctum::actingAs($super);

        $this->withHeader('X-Tenant-Id', $tenantA->id)
            ->postJson('/api/v1/permission-profiles', [
                'name' => 'Full system access',
                'scope' => 'platform',
                'capabilities' => PermissionCapability::values(),
                'grants_platform_super' => true,
                'tenant_ids' => [$tenantA->id, $tenantB->id],
            ])
            ->assertCreated()
            ->assertJsonPath('scope', 'platform')
            ->assertJsonPath('grants_platform_super', true)
            ->assertJsonCount(2, 'tenant_ids');
    }

    public function test_super_created_platform_super_profile_hidden_from_tenant_admin_by_default(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        $super = User::factory()->create(['is_platform_super' => true]);

        $profile = PermissionProfile::factory()->grantsPlatformSuper()->create([
            'created_by_user_id' => $super->id,
            'visible_to_client' => false,
        ]);
        $profile->tenants()->attach($tenant->id);

        Sanctum::actingAs($owner);

        $ids = $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/permission-profiles')
            ->assertOk()
            ->json('*.id');

        $this->assertNotContains($profile->id, $ids, 'grants_platform_super profile must be hidden by default');
    }

    public function test_visible_to_client_flag_reveals_platform_super_profile_to_tenant_admin(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        $super = User::factory()->create(['is_platform_super' => true]);

        $profile = PermissionProfile::factory()->grantsPlatformSuper()->create([
            'created_by_user_id' => $super->id,
            'visible_to_client' => true,
        ]);
        $profile->tenants()->attach($tenant->id);

        Sanctum::actingAs($owner);

        $ids = $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/permission-profiles')
            ->assertOk()
            ->json('*.id');

        $this->assertContains($profile->id, $ids);
    }

    public function test_tenant_admin_cannot_edit_a_platform_scoped_profile_even_if_assigned_to_their_tenant(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        $super = User::factory()->create(['is_platform_super' => true]);

        $profile = PermissionProfile::factory()->platform()->create([
            'created_by_user_id' => $super->id,
            'visible_to_client' => true,
        ]);
        $profile->tenants()->attach($tenant->id);

        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->patchJson('/api/v1/permission-profiles/'.$profile->id, ['name' => 'Hijacked'])
            ->assertStatus(403)
            ->assertJsonPath('error', 'PLATFORM_SUPER_GRANT_FORBIDDEN');
    }

    public function test_owner_can_edit_and_delete_their_own_tenant_scoped_profile(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        Sanctum::actingAs($owner);

        $created = $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/permission-profiles', [
                'name' => 'Editable',
                'scope' => 'tenant',
                'capabilities' => [PermissionCapability::TicketsManage->value],
            ])
            ->assertCreated();
        $id = $created->json('id');

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->patchJson('/api/v1/permission-profiles/'.$id, ['name' => 'Renamed'])
            ->assertOk()
            ->assertJsonPath('name', 'Renamed');

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->deleteJson('/api/v1/permission-profiles/'.$id)
            ->assertOk()
            ->assertJsonPath('deleted', true);

        $this->assertDatabaseMissing('permission_profiles', ['id' => $id]);
    }

    public function test_profile_isolated_by_tenant(): void
    {
        [$tenantA, $ownerA] = $this->seedOwnerTenant();
        $tenantB = Tenant::factory()->create();
        $ownerB = User::factory()->create();
        TenantMembership::factory()->owner()->create(['tenant_id' => $tenantB->id, 'user_id' => $ownerB->id]);

        Sanctum::actingAs($ownerA);
        $this->withHeader('X-Tenant-Id', $tenantA->id)
            ->postJson('/api/v1/permission-profiles', [
                'name' => 'Tenant A only',
                'scope' => 'tenant',
                'capabilities' => [PermissionCapability::TicketsManage->value],
            ])
            ->assertCreated();

        Sanctum::actingAs($ownerB);
        $ids = $this->withHeader('X-Tenant-Id', $tenantB->id)
            ->getJson('/api/v1/permission-profiles')
            ->assertOk()
            ->json('*.name');

        $this->assertNotContains('Tenant A only', $ids);
    }

    /**
     * @return array{0: Tenant, 1: User}
     */
    private function seedOwnerTenant(): array
    {
        $tenant = Tenant::factory()->create();
        $owner = User::factory()->create(['email' => 'owner@example.com']);
        TenantMembership::factory()->owner()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $owner->id,
        ]);

        return [$tenant, $owner];
    }
}
