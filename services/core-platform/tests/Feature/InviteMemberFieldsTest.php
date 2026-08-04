<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Domain\Shared\MembershipRole;
use App\Domain\Shared\MembershipStatus;
use App\Domain\Shared\PermissionCapability;
use App\Models\PermissionProfile;
use App\Models\Team;
use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** USR-01 / REM4-02 — invite requires name/cpf/password for new users; job_title/team/profile always. */
final class InviteMemberFieldsTest extends TestCase
{
    use RefreshDatabase;

    public function test_new_user_invite_requires_name_cpf_and_password(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/memberships', [
                'email' => 'incomplete@example.com',
                'role' => 'member',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name', 'cpf', 'password']);
    }

    public function test_new_user_invite_with_full_fields_and_team_profile(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();

        $profile = PermissionProfile::query()->create([
            'id' => (string) Str::ulid(),
            'name' => 'Suporte',
            'scope' => 'tenant',
            'owner_tenant_id' => $tenant->id,
            'created_by_user_id' => $owner->id,
            'grants_platform_super' => false,
            'visible_to_client' => true,
            'capabilities' => [PermissionCapability::TicketsManage->value],
        ]);
        $profile->tenants()->attach($tenant->id);

        $team = Team::query()->create([
            'id' => (string) Str::ulid(),
            'tenant_id' => $tenant->id,
            'name' => 'N1 Desk',
        ]);

        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/memberships', [
                'email' => 'fullhire@example.com',
                'role' => 'member',
                'name' => 'Full Hire',
                'cpf' => '111.444.777-35',
                'job_title' => 'Analista',
                'password' => 'SecretPass1!',
                'password_confirmation' => 'SecretPass1!',
                'team_id' => $team->id,
                'permission_profile_id' => $profile->id,
            ])
            ->assertCreated()
            ->assertJsonPath('name', 'Full Hire')
            ->assertJsonPath('job_title', 'Analista')
            ->assertJsonPath('permission_profile_id', $profile->id)
            ->assertJsonPath('status', 'active');

        $user = User::query()->where('email', 'fullhire@example.com')->firstOrFail();
        $this->assertSame('11144477735', $user->cpf);
        $this->assertSame('Analista', $user->job_title);
        $this->assertTrue($team->users()->whereKey($user->id)->exists());
    }

    public function test_existing_user_invite_skips_name_cpf_password_requirements(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        $existing = User::factory()->create(['email' => 'already@example.com']);
        $other = Tenant::factory()->create();
        TenantMembership::factory()->create([
            'tenant_id' => $other->id,
            'user_id' => $existing->id,
            'role' => MembershipRole::Member,
            'status' => MembershipStatus::Active,
        ]);

        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/memberships', [
                'email' => 'already@example.com',
                'role' => 'member',
                ...$this->inviteeFields($tenant, $owner),
            ])
            ->assertCreated()
            ->assertJsonPath('email', 'already@example.com');
    }

    /**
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
        $owner = User::factory()->create();
        TenantMembership::factory()->owner()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $owner->id,
        ]);

        return [$tenant, $owner];
    }
}
