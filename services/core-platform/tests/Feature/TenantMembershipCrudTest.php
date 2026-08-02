<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Domain\Shared\MembershipRole;
use App\Domain\Shared\MembershipStatus;
use App\Events\MembershipInvited;
use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

final class TenantMembershipCrudTest extends TestCase
{
    use RefreshDatabase;

    public function test_owner_lists_memberships(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        $other = User::factory()->create(['email' => 'peer@example.com']);
        TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $other->id,
            'role' => MembershipRole::Member,
        ]);

        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/memberships')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonFragment(['email' => $owner->email, 'role' => 'owner'])
            ->assertJsonFragment(['email' => 'peer@example.com', 'role' => 'member']);
    }

    public function test_member_cannot_list_memberships(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        $member = User::factory()->create();
        TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $member->id,
            'role' => MembershipRole::Member,
        ]);

        Sanctum::actingAs($member);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/memberships')
            ->assertForbidden();
    }

    public function test_admin_invites_user_by_email(): void
    {
        Event::fake([MembershipInvited::class]);

        [$tenant, $owner] = $this->seedOwnerTenant();
        $admin = User::factory()->create();
        TenantMembership::factory()->admin()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $admin->id,
        ]);

        Sanctum::actingAs($admin);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/memberships', [
                'email' => 'newhire@example.com',
                'role' => 'member',
                'password' => 'SecretPass1!',
                'password_confirmation' => 'SecretPass1!',
            ])
            ->assertCreated()
            ->assertJsonPath('email', 'newhire@example.com')
            ->assertJsonPath('role', 'member')
            ->assertJsonPath('status', 'active');

        $this->assertDatabaseHas('users', ['email' => 'newhire@example.com']);
        $this->assertDatabaseHas('tenant_memberships', [
            'tenant_id' => $tenant->id,
            'status' => MembershipStatus::Active->value,
            'role' => MembershipRole::Member->value,
        ]);

        Event::assertDispatched(MembershipInvited::class);
    }

    public function test_invite_existing_active_membership_conflicts(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/memberships', [
                'email' => $owner->email,
                'role' => 'admin',
                'password' => 'SecretPass1!',
                'password_confirmation' => 'SecretPass1!',
            ])
            ->assertStatus(409)
            ->assertJsonPath('error', 'MEMBERSHIP_EXISTS');
    }

    public function test_cannot_revoke_last_owner(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        $membership = TenantMembership::query()
            ->where('tenant_id', $tenant->id)
            ->where('user_id', $owner->id)
            ->firstOrFail();

        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->deleteJson('/api/v1/memberships/'.$membership->id)
            ->assertStatus(422)
            ->assertJsonPath('error', 'LAST_OWNER_REQUIRED');
    }

    public function test_owner_can_revoke_member(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        $member = User::factory()->create();
        $membership = TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $member->id,
        ]);

        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->deleteJson('/api/v1/memberships/'.$membership->id)
            ->assertOk()
            ->assertJsonPath('status', 'suspended');
    }

    public function test_owner_can_update_role(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        $member = User::factory()->create();
        $membership = TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $member->id,
        ]);

        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->patchJson('/api/v1/memberships/'.$membership->id, [
                'role' => 'admin',
            ])
            ->assertOk()
            ->assertJsonPath('role', 'admin');
    }

    public function test_include_blocked_when_active_seats_exhausted(): void
    {
        config(['nexus.max_seats' => 2]);

        [$tenant, $owner] = $this->seedOwnerTenant();
        $peer = User::factory()->create();
        TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $peer->id,
            'role' => MembershipRole::Member,
            'status' => MembershipStatus::Active,
        ]);

        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/memberships', [
                'email' => 'overflow@example.com',
                'role' => 'member',
                'password' => 'SecretPass1!',
                'password_confirmation' => 'SecretPass1!',
            ])
            ->assertStatus(422)
            ->assertJsonPath('error', 'SEAT_LIMIT_EXCEEDED');

        $this->assertDatabaseMissing('users', ['email' => 'overflow@example.com']);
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
