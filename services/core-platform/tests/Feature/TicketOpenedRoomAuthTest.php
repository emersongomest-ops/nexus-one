<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Domain\Shared\MembershipRole;
use App\Domain\Shared\MembershipStatus;
use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * RN request: "todos que têm como área o mesmo que o chamado devem ser notificados" — this
 * only works if the room itself is gated by tag, otherwise anyone could join and it's not
 * actually "by area". `tags` (ChatTag) is the existing per-member area concept.
 */
final class TicketOpenedRoomAuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_member_tagged_support_can_join_the_support_team_room(): void
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create();
        TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $user->id,
            'role' => MembershipRole::Member,
            'status' => MembershipStatus::Active,
            'tags' => ['support'],
        ]);

        Sanctum::actingAs($user);

        $this->postJson('/api/broadcasting/auth', [
            'channel_name' => 'private-tenant.'.$tenant->id.'.team.support',
            'socket_id' => '1234.5678',
        ])->assertOk();
    }

    public function test_member_without_the_tag_cannot_join_the_room(): void
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create();
        TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $user->id,
            'role' => MembershipRole::Member,
            'status' => MembershipStatus::Active,
            'tags' => ['billing'],
        ]);

        Sanctum::actingAs($user);

        $this->postJson('/api/broadcasting/auth', [
            'channel_name' => 'private-tenant.'.$tenant->id.'.team.support',
            'socket_id' => '1234.5678',
        ])->assertForbidden();
    }

    public function test_suspended_member_with_the_tag_cannot_join(): void
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create();
        TenantMembership::factory()->suspended()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $user->id,
            'tags' => ['support'],
        ]);

        Sanctum::actingAs($user);

        $this->postJson('/api/broadcasting/auth', [
            'channel_name' => 'private-tenant.'.$tenant->id.'.team.support',
            'socket_id' => '1234.5678',
        ])->assertForbidden();
    }

    public function test_tag_does_not_leak_across_tenants(): void
    {
        $tenantA = Tenant::factory()->create();
        $tenantB = Tenant::factory()->create();
        $user = User::factory()->create();
        TenantMembership::factory()->create([
            'tenant_id' => $tenantA->id,
            'user_id' => $user->id,
            'tags' => ['support'],
        ]);

        Sanctum::actingAs($user);

        $this->postJson('/api/broadcasting/auth', [
            'channel_name' => 'private-tenant.'.$tenantB->id.'.team.support',
            'socket_id' => '1234.5678',
        ])->assertForbidden();
    }
}
