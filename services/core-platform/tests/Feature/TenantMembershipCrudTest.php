<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Domain\Shared\MembershipRole;
use App\Domain\Shared\MembershipStatus;
use App\Domain\Shared\PermissionCapability;
use App\Events\MembershipInvited;
use App\Models\Concerns\BelongsToTenantScope;
use App\Models\PermissionProfile;
use App\Models\Team;
use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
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

    /**
     * Quality review finding: listForTenant used to be a plain unbounded get() — every
     * listing now takes limit/offset so a growing tenant never triggers one giant query.
     */
    public function test_membership_listing_honors_limit_and_offset(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        for ($i = 0; $i < 4; $i++) {
            TenantMembership::factory()->create([
                'tenant_id' => $tenant->id,
                'user_id' => User::factory()->create()->id,
                'role' => MembershipRole::Member,
            ]);
        }
        // owner + 4 members = 5 total.

        Sanctum::actingAs($owner);

        $page1 = $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/memberships?limit=2&offset=0')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.limit', 2)
            ->assertJsonPath('meta.offset', 0)
            ->assertJsonPath('meta.has_more', true);

        $page1Ids = collect($page1->json('data'))->pluck('id')->all();

        $page2 = $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/memberships?limit=2&offset=2')
            ->assertOk()
            ->assertJsonCount(2, 'data');
        $page2Ids = collect($page2->json('data'))->pluck('id')->all();

        $this->assertEmpty(array_intersect($page1Ids, $page2Ids), 'pages must not overlap');

        $lastPage = $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/memberships?limit=2&offset=4')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.has_more', false);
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
                'name' => 'New Hire',
                'cpf' => '111.444.777-35',
                'password' => 'SecretPass1!',
                'password_confirmation' => 'SecretPass1!',
                ...$this->inviteeFields($tenant, $owner),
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

    /**
     * Security review finding (P0): inviting an existing user's email from a DIFFERENT
     * tenant must never reset their password or grant global flags — it must only create a
     * membership row. Before this fix, tenant A's admin could take over ANY existing
     * account, in ANY tenant, just by "inviting" its email with a new password.
     */
    public function test_inviting_existing_user_from_another_tenant_never_changes_their_password(): void
    {
        Event::fake([MembershipInvited::class]);

        [$tenantA, $adminA] = $this->seedOwnerTenant();
        $tenantB = Tenant::factory()->create();
        $victim = User::factory()->create([
            'email' => 'victim@example.com',
            'password' => bcrypt('victim-original-password'),
        ]);
        TenantMembership::factory()->owner()->create([
            'tenant_id' => $tenantB->id,
            'user_id' => $victim->id,
        ]);
        $victim->refresh();
        $originalPasswordHash = $victim->password;
        $originalPlatformSuper = (bool) $victim->is_platform_super;

        Sanctum::actingAs($adminA);

        $this->withHeader('X-Tenant-Id', $tenantA->id)
            ->postJson('/api/v1/memberships', [
                'email' => 'victim@example.com',
                'role' => 'member',
                'password' => 'attacker-chosen-password',
                'password_confirmation' => 'attacker-chosen-password',
                ...$this->inviteeFields($tenantA, $adminA),
            ])
            ->assertCreated()
            ->assertJsonPath('email', 'victim@example.com')
            ->assertJsonPath('status', 'active');

        $victim->refresh();
        $this->assertSame($originalPasswordHash, $victim->password, 'existing account password must be untouched');
        $this->assertSame($originalPlatformSuper, (bool) $victim->is_platform_super);
        $this->assertFalse(
            Hash::check('attacker-chosen-password', $victim->password),
            'attacker-chosen password must not work',
        );
        $this->assertTrue(
            Hash::check('victim-original-password', $victim->password),
            'original password must still work',
        );

        // Victim now also has an active membership in tenant A — that part of "invite" is
        // legitimate; only the credential/global-flag mutation was the vulnerability.
        $this->assertDatabaseHas('tenant_memberships', [
            'tenant_id' => $tenantA->id,
            'user_id' => $victim->id,
            'status' => MembershipStatus::Active->value,
        ]);
        // ...and their original tenant B membership is untouched.
        $this->assertDatabaseHas('tenant_memberships', [
            'tenant_id' => $tenantB->id,
            'user_id' => $victim->id,
            'status' => MembershipStatus::Active->value,
        ]);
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
                ...$this->inviteeFields($tenant, $owner),
            ])
            ->assertStatus(409)
            ->assertJsonPath('error', 'MEMBERSHIP_EXISTS');
    }

    public function test_cannot_revoke_last_owner(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        // Setup runs outside HTTP middleware — BelongsToTenantScope is fail-closed.
        $membership = TenantMembership::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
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

    public function test_owner_can_patch_job_title_and_permission_profile(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        $member = User::factory()->create(['job_title' => 'Analista']);
        $membership = TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $member->id,
        ]);
        $profile = \App\Models\PermissionProfile::query()->create([
            'id' => (string) \Illuminate\Support\Str::ulid(),
            'name' => 'Ops profile',
            'scope' => 'tenant',
            'owner_tenant_id' => $tenant->id,
            'created_by_user_id' => $owner->id,
            'grants_platform_super' => false,
            'visible_to_client' => true,
            'capabilities' => [],
        ]);
        $profile->tenants()->attach($tenant->id);

        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->patchJson('/api/v1/memberships/'.$membership->id, [
                'job_title' => 'Gerente',
                'permission_profile_id' => $profile->id,
            ])
            ->assertOk()
            ->assertJsonPath('job_title', 'Gerente')
            ->assertJsonPath('permission_profile_id', $profile->id)
            ->assertJsonPath('permission_profile_name', 'Ops profile');

        $this->assertDatabaseHas('users', [
            'id' => $member->id,
            'job_title' => 'Gerente',
        ]);
        $this->assertDatabaseHas('tenant_memberships', [
            'id' => $membership->id,
            'permission_profile_id' => $profile->id,
        ]);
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
                'name' => 'New Hire',
                'cpf' => '111.444.777-35',
                'password' => 'SecretPass1!',
                'password_confirmation' => 'SecretPass1!',
                ...$this->inviteeFields($tenant, $owner),
            ])
            ->assertStatus(422)
            ->assertJsonPath('error', 'SEAT_LIMIT_EXCEEDED');

        $this->assertDatabaseMissing('users', ['email' => 'overflow@example.com']);
    }

    /**
     * ADR-NX-012 — product/security review finding: the seat limit enforced at invite time
     * used to be a flat config number, ignoring which plan the tenant actually pays for. This
     * proves the real end-to-end wiring: Billing's plan.max_seats (not nexus.max_seats) is
     * what gates the invite.
     */
    public function test_seat_limit_comes_from_tenants_billing_plan_not_flat_config(): void
    {
        config(['nexus.billing_url' => 'http://127.0.0.1:8007', 'nexus.max_seats' => 999]);

        [$tenant, $owner] = $this->seedOwnerTenant();
        // Billing says this tenant's plan allows only 1 seat — tighter than the huge config
        // fallback above, so if this passes, Billing (not config) is what decided the limit.
        Http::fake([
            'http://127.0.0.1:8007/api/v1/billing/subscription' => Http::response([
                'id' => 'sub_1',
                'status' => 'active',
                'plan' => ['code' => 'starter', 'max_seats' => 1],
            ], 200),
        ]);

        Sanctum::actingAs($owner);

        // Owner alone already fills the 1-seat plan.
        // BillingSeatQuotaResolver requires a Bearer token on the inbound request to call Billing.
        $token = $owner->createToken('test')->plainTextToken;
        $this->withToken($token)
            ->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/memberships', [
                'email' => 'second@example.com',
                'role' => 'member',
                'name' => 'New Hire',
                'cpf' => '111.444.777-35',
                'password' => 'SecretPass1!',
                'password_confirmation' => 'SecretPass1!',
                ...$this->inviteeFields($tenant, $owner),
            ])
            ->assertStatus(422)
            ->assertJsonPath('error', 'SEAT_LIMIT_EXCEEDED');

        $this->assertDatabaseMissing('users', ['email' => 'second@example.com']);
    }

    public function test_owner_can_patch_allowlisted_membership_tags(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        $peer = User::factory()->create();
        $membership = TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $peer->id,
            'role' => MembershipRole::Member,
        ]);

        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->patchJson('/api/v1/memberships/'.$membership->id, [
                'tags' => ['Support', 'hacker', 'ops', 'ops'],
            ])
            ->assertOk()
            ->assertJsonPath('tags', ['support', 'ops']);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/directory')
            ->assertOk()
            ->assertJsonPath('tag_catalog.0', 'support')
            ->assertJsonFragment([
                'user_id' => $peer->id,
                'tags' => ['support', 'ops'],
            ]);
    }

    /**
     * REM4-02 — job_title/team_id/permission_profile_id required on every invite payload.
     *
     * @return array{job_title: string, team_id: string, permission_profile_id: string}
     */
    private function inviteeFields(Tenant $tenant, User $creator): array
    {
        $profile = PermissionProfile::query()->create([
            'id' => (string) Str::ulid(),
            'name' => 'Invite profile',
            'scope' => 'tenant',
            'owner_tenant_id' => $tenant->id,
            'created_by_user_id' => $creator->id,
            'grants_platform_super' => false,
            'visible_to_client' => true,
            'capabilities' => [PermissionCapability::TicketsManage->value],
        ]);
        $profile->tenants()->attach($tenant->id);

        $team = Team::query()->create([
            'id' => (string) Str::ulid(),
            'tenant_id' => $tenant->id,
            'name' => 'Invite team',
        ]);

        return [
            'job_title' => 'Analista',
            'team_id' => $team->id,
            'permission_profile_id' => $profile->id,
        ];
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
