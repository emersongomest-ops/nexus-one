<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use App\Models\UserActivityEvent;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** T7 — tenant audit feed for owner/admin; members forbidden; cross-tenant isolated. */
final class TenantAuditActivityTest extends TestCase
{
    use RefreshDatabase;

    public function test_member_cannot_list_tenant_audit(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        $member = User::factory()->create(['email' => 'member@example.com']);
        TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $member->id,
        ]);

        Sanctum::actingAs($member);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/audit/activity')
            ->assertForbidden();
    }

    public function test_owner_lists_tenant_events_and_excludes_other_tenant(): void
    {
        [$tenantA, $ownerA] = $this->seedOwnerTenant();
        $tenantB = Tenant::factory()->create();
        $ownerB = User::factory()->create(['email' => 'owner-b@example.com']);
        TenantMembership::factory()->owner()->create([
            'tenant_id' => $tenantB->id,
            'user_id' => $ownerB->id,
        ]);

        UserActivityEvent::record($ownerA->id, $tenantA->id, 'membership.invited', ['role' => 'member']);
        UserActivityEvent::record($ownerA->id, null, 'auth.login', ['ip' => '1.1.1.1']);
        UserActivityEvent::record($ownerB->id, $tenantB->id, 'membership.invited', ['role' => 'admin']);
        UserActivityEvent::record($ownerB->id, null, 'auth.login', ['ip' => '9.9.9.9']);

        Sanctum::actingAs($ownerA);

        $res = $this->withHeader('X-Tenant-Id', $tenantA->id)
            ->getJson('/api/v1/audit/activity')
            ->assertOk();

        $types = $res->json('data.*.type');
        $this->assertContains('membership.invited', $types);
        $this->assertContains('auth.login', $types);
        $this->assertCount(2, $res->json('data'));
        $this->assertSame($ownerA->email, $res->json('data.0.user_email'));
    }

    public function test_type_filter_narrows_results(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        UserActivityEvent::record($owner->id, $tenant->id, 'membership.invited', ['role' => 'member']);
        UserActivityEvent::record($owner->id, $tenant->id, 'membership.revoked', ['role' => 'member']);

        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/audit/activity?type=membership.revoked')
            ->assertOk()
            ->assertJsonPath('data.0.type', 'membership.revoked')
            ->assertJsonCount(1, 'data');
    }

    public function test_types_discovers_distinct_activity_types(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        UserActivityEvent::record($owner->id, $tenant->id, 'membership.invited', ['role' => 'member']);
        UserActivityEvent::record($owner->id, null, 'auth.login', ['ip' => '1.1.1.1']);
        UserActivityEvent::record($owner->id, $tenant->id, 'membership.invited', ['role' => 'admin']);

        Sanctum::actingAs($owner);

        $res = $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/audit/activity/types')
            ->assertOk();

        $types = $res->json('data');
        $this->assertContains('auth.login', $types);
        $this->assertContains('membership.invited', $types);
        $this->assertContains('auth.login', $res->json('catalog'));
    }

    /**
     * @return array{0: Tenant, 1: User}
     */
    private function seedOwnerTenant(): array
    {
        $tenant = Tenant::factory()->create();
        $owner = User::factory()->create(['email' => 'owner-a@example.com']);
        TenantMembership::factory()->owner()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $owner->id,
        ]);

        return [$tenant, $owner];
    }
}
