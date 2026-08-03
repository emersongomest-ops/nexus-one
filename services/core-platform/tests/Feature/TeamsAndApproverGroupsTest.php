<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\ApproverGroup;
use App\Models\Team;
use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** ADR-NX-043 Fatia 1 — Equipes + Grupos aprovadores N:N. */
final class TeamsAndApproverGroupsTest extends TestCase
{
    use RefreshDatabase;

    public function test_owner_creates_team_with_members(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        $member = User::factory()->create();
        TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $member->id,
        ]);
        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/teams', [
                'name' => 'Implantação N1',
                'description' => 'Ops',
                'user_ids' => [$member->id, $owner->id],
            ])
            ->assertCreated()
            ->assertJsonPath('name', 'Implantação N1')
            ->assertJsonCount(2, 'user_ids');
    }

    public function test_rejects_user_outside_tenant(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        $outsider = User::factory()->create();
        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/teams', [
                'name' => 'Bad',
                'user_ids' => [$outsider->id],
            ])
            ->assertStatus(422);
    }

    public function test_member_can_list_but_not_create_approver_group(): void
    {
        [$tenant] = $this->seedOwnerTenant();
        $member = User::factory()->create();
        TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $member->id,
        ]);
        Sanctum::actingAs($member);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/approver-groups')
            ->assertOk();

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/approver-groups', ['name' => 'CAB'])
            ->assertForbidden();
    }

    public function test_owner_updates_and_deletes_approver_group(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        Sanctum::actingAs($owner);

        $created = $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/approver-groups', [
                'name' => 'CAB',
                'user_ids' => [$owner->id],
            ])
            ->assertCreated()
            ->json();

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->patchJson('/api/v1/approver-groups/'.$created['id'], [
                'name' => 'CAB Nordeste',
                'user_ids' => [$owner->id],
            ])
            ->assertOk()
            ->assertJsonPath('name', 'CAB Nordeste');

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->deleteJson('/api/v1/approver-groups/'.$created['id'])
            ->assertOk();

        $this->assertDatabaseMissing('approver_groups', ['id' => $created['id']]);
    }

    public function test_idor_other_tenant_team_not_found(): void
    {
        [$tenantA, $ownerA] = $this->seedOwnerTenant('a@example.com');
        [$tenantB, $ownerB] = $this->seedOwnerTenant('b@example.com');
        Sanctum::actingAs($ownerA);
        $team = $this->withHeader('X-Tenant-Id', $tenantA->id)
            ->postJson('/api/v1/teams', ['name' => 'Only A', 'user_ids' => [$ownerA->id]])
            ->assertCreated()
            ->json('id');

        Sanctum::actingAs($ownerB);
        $this->withHeader('X-Tenant-Id', $tenantB->id)
            ->patchJson('/api/v1/teams/'.$team, ['name' => 'Hijack'])
            ->assertNotFound();
    }

    /**
     * @return array{0: Tenant, 1: User}
     */
    private function seedOwnerTenant(string $email = 'owner@example.com'): array
    {
        $tenant = Tenant::factory()->create();
        $owner = User::factory()->create(['email' => $email]);
        TenantMembership::factory()->owner()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $owner->id,
        ]);

        return [$tenant, $owner];
    }
}
