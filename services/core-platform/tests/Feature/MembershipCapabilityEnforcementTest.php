<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Domain\Shared\PermissionCapability;
use App\Models\Concerns\BelongsToTenantScope;
use App\Models\PermissionProfile;
use App\Models\Team;
use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * B3 R5-01 — real server-side enforcement of PermissionCapability, not just a front-end
 * hint (see PermissionCapability docblock + App\Support\Authz\MembershipCapabilityChecker).
 *
 * Covers the "team.manage" gate on membership invite (POST /api/v1/memberships). Every
 * payload here includes job_title/team_id/permission_profile_id for the INVITEE — REM4-02/R4
 * makes those unconditionally required on this endpoint, unrelated to and independent of the
 * ACTOR's own capability gate under test (the actor's gating profile is a separate
 * TenantMembership.permission_profile_id, asserted via seedAdminWithProfile()/seedOwnerTenant()).
 *
 * - No profile assigned on the actor's OWN membership → legacy role-only behavior (owner/admin
 *   can invite regardless of any capability list).
 * - Profile assigned to the actor WITHOUT team.manage → 403 CAPABILITY_DENIED even though the
 *   actor's ROLE (owner/admin) would otherwise be allowed to invite.
 * - Profile assigned to the actor WITH team.manage → 201, same as the no-profile case.
 */
final class MembershipCapabilityEnforcementTest extends TestCase
{
    use RefreshDatabase;

    public function test_owner_without_any_profile_can_invite_role_only_backward_compat(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        $invitee = $this->inviteeFields($tenant, $owner);

        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/memberships', [
                'email' => 'legacy-invite@example.com',
                'role' => 'member',
                'name' => 'Legacy Invite',
                'cpf' => '111.444.777-35',
                'password' => 'SecretPass1!',
                'password_confirmation' => 'SecretPass1!',
                ...$invitee,
            ])
            ->assertCreated()
            ->assertJsonPath('email', 'legacy-invite@example.com');
    }

    public function test_admin_with_role_but_without_team_manage_capability_gets_403(): void
    {
        [$tenant, $admin] = $this->seedAdminWithProfile(actorCapabilities: [
            PermissionCapability::TicketsManage->value,
        ]);
        $invitee = $this->inviteeFields($tenant, $admin);

        Sanctum::actingAs($admin);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/memberships', [
                'email' => 'blocked-invite@example.com',
                'role' => 'member',
                'name' => 'Blocked Invite',
                'cpf' => '111.444.777-35',
                'password' => 'SecretPass1!',
                'password_confirmation' => 'SecretPass1!',
                ...$invitee,
            ])
            ->assertStatus(403)
            ->assertJsonPath('error', 'CAPABILITY_DENIED');

        $this->assertDatabaseMissing('users', ['email' => 'blocked-invite@example.com']);
    }

    public function test_admin_with_team_manage_capability_can_invite(): void
    {
        [$tenant, $admin] = $this->seedAdminWithProfile(actorCapabilities: [
            PermissionCapability::TeamManage->value,
        ]);
        $invitee = $this->inviteeFields($tenant, $admin);

        Sanctum::actingAs($admin);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/memberships', [
                'email' => 'allowed-invite@example.com',
                'role' => 'member',
                'name' => 'Allowed Invite',
                'cpf' => '111.444.777-35',
                'password' => 'SecretPass1!',
                'password_confirmation' => 'SecretPass1!',
                ...$invitee,
            ])
            ->assertCreated()
            ->assertJsonPath('email', 'allowed-invite@example.com');
    }

    public function test_empty_capabilities_profile_blocks_invite_even_for_owner(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        $ownerProfile = $this->makeProfile($tenant, $owner, capabilities: []);
        TenantMembership::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
            ->where('tenant_id', $tenant->id)
            ->where('user_id', $owner->id)
            ->update(['permission_profile_id' => $ownerProfile->id]);
        $invitee = $this->inviteeFields($tenant, $owner);

        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/memberships', [
                'email' => 'owner-blocked@example.com',
                'role' => 'member',
                'name' => 'Owner Blocked',
                'cpf' => '111.444.777-35',
                'password' => 'SecretPass1!',
                'password_confirmation' => 'SecretPass1!',
                ...$invitee,
            ])
            ->assertStatus(403)
            ->assertJsonPath('error', 'CAPABILITY_DENIED');
    }

    /**
     * R6 follow-up (consistency review) — RevokeTenantMembershipAction had NO capability
     * check at all, unlike its siblings (invite/update both gate on team.manage). The
     * `manageMembers` Gate the controller runs first is role-only, so without this fix an
     * admin whose profile omits team.manage could still revoke a membership even though
     * inviting/updating members was already blocked for them.
     */
    public function test_admin_with_role_but_without_team_manage_capability_cannot_revoke_member(): void
    {
        [$tenant, $admin] = $this->seedAdminWithProfile(actorCapabilities: [
            PermissionCapability::TicketsManage->value,
        ]);
        $target = User::factory()->create();
        $targetMembership = TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $target->id,
        ]);

        Sanctum::actingAs($admin);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->deleteJson('/api/v1/memberships/'.$targetMembership->id)
            ->assertStatus(403)
            ->assertJsonPath('error', 'CAPABILITY_DENIED');

        $this->assertDatabaseHas('tenant_memberships', [
            'id' => $targetMembership->id,
            'status' => 'active',
        ]);
    }

    public function test_admin_with_team_manage_capability_can_revoke_member(): void
    {
        [$tenant, $admin] = $this->seedAdminWithProfile(actorCapabilities: [
            PermissionCapability::TeamManage->value,
        ]);
        $target = User::factory()->create();
        $targetMembership = TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $target->id,
        ]);

        Sanctum::actingAs($admin);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->deleteJson('/api/v1/memberships/'.$targetMembership->id)
            ->assertOk();

        $this->assertDatabaseHas('tenant_memberships', [
            'id' => $targetMembership->id,
            'status' => 'suspended',
        ]);
    }

    public function test_me_endpoint_exposes_null_capabilities_when_no_profile_assigned(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/me')
            ->assertOk()
            ->assertJsonPath('capabilities', null);
    }

    public function test_me_endpoint_exposes_profile_capabilities_array_when_assigned(): void
    {
        [$tenant, $admin] = $this->seedAdminWithProfile(actorCapabilities: [
            PermissionCapability::TeamManage->value,
            PermissionCapability::AlertsSend->value,
        ]);
        Sanctum::actingAs($admin);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/me')
            ->assertOk()
            ->assertJsonPath('capabilities', [
                PermissionCapability::TeamManage->value,
                PermissionCapability::AlertsSend->value,
            ]);
    }

    /**
     * @return array{0: Tenant, 1: User}
     */
    private function seedOwnerTenant(): array
    {
        $tenant = Tenant::factory()->create();
        $owner = User::factory()->create();
        TenantMembership::factory()->owner()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $owner->id,
        ]);

        return [$tenant, $owner];
    }

    /**
     * Admin (not owner) with an assigned permission_profile — admin role alone already
     * satisfies PlatformAbac::canAssignMembershipRole() for inviting a 'member', so any 403
     * observed here is coming from the capability gate, not the role ceiling.
     *
     * @param  list<string>  $actorCapabilities
     * @return array{0: Tenant, 1: User}
     */
    private function seedAdminWithProfile(array $actorCapabilities): array
    {
        $tenant = Tenant::factory()->create();
        $owner = User::factory()->create();
        TenantMembership::factory()->owner()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $owner->id,
        ]);

        $admin = User::factory()->create();
        $profile = $this->makeProfile($tenant, $owner, $actorCapabilities);

        TenantMembership::factory()->admin()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $admin->id,
            'permission_profile_id' => $profile->id,
        ]);

        return [$tenant, $admin];
    }

    /** @param list<string> $capabilities */
    private function makeProfile(Tenant $tenant, User $creator, array $capabilities): PermissionProfile
    {
        $profile = PermissionProfile::query()->create([
            'id' => (string) Str::ulid(),
            'name' => 'B3 R5-01 test profile '.Str::random(6),
            'scope' => 'tenant',
            'owner_tenant_id' => $tenant->id,
            'created_by_user_id' => $creator->id,
            'grants_platform_super' => false,
            'visible_to_client' => true,
            'capabilities' => $capabilities,
        ]);
        $profile->tenants()->attach($tenant->id);

        return $profile;
    }

    /**
     * REM4-02/R4 — job_title/team_id/permission_profile_id are unconditionally required on
     * every invite regardless of the actor's OWN capability profile under test above; this
     * seeds a throwaway team + profile FOR THE INVITEE so payloads pass that validation.
     *
     * @return array{job_title: string, team_id: string, permission_profile_id: string}
     */
    private function inviteeFields(Tenant $tenant, User $creator): array
    {
        $team = Team::query()->create([
            'id' => (string) Str::ulid(),
            'tenant_id' => $tenant->id,
            'name' => 'Invitee team '.Str::random(6),
        ]);
        $invoiceeProfile = $this->makeProfile($tenant, $creator, capabilities: []);

        return [
            'job_title' => 'Analista',
            'team_id' => $team->id,
            'permission_profile_id' => $invoiceeProfile->id,
        ];
    }
}
