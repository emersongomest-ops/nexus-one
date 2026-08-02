<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\TenantSeatQuota;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** ADR-NX-040 — Billing pushes plan max_seats into Core mirror. */
final class SeatQuotaSyncTest extends TestCase
{
    use RefreshDatabase;

    public function test_internal_seat_quota_sync_requires_token(): void
    {
        config(['nexus.internal_token' => 'lab-internal-token']);

        $this->postJson('/api/v1/internal/billing/seat-quota', [
            'tenant_id' => 'ten-1',
            'max_seats' => 25,
        ])->assertUnauthorized();
    }

    public function test_internal_seat_quota_sync_upserts_mirror(): void
    {
        config(['nexus.internal_token' => 'lab-internal-token']);

        $this->postJson('/api/v1/internal/billing/seat-quota', [
            'tenant_id' => '01TENANTSEAT00000000000001',
            'max_seats' => 40,
            'source' => 'billing_subscribe',
            'correlation_id' => 'corr-seat-1',
        ], [
            'X-Nexus-Internal-Token' => 'lab-internal-token',
        ])
            ->assertStatus(202)
            ->assertJsonPath('synced', true)
            ->assertJsonPath('max_seats', 40)
            ->assertJsonPath('source', 'billing_subscribe');

        $this->assertDatabaseHas('tenant_seat_quotas', [
            'tenant_id' => '01TENANTSEAT00000000000001',
            'max_seats' => 40,
            'source' => 'billing_subscribe',
        ]);

        $this->postJson('/api/v1/internal/billing/seat-quota', [
            'tenant_id' => '01TENANTSEAT00000000000001',
            'max_seats' => 80,
        ], [
            'X-Nexus-Internal-Token' => 'lab-internal-token',
        ])->assertStatus(202);

        $this->assertSame(1, TenantSeatQuota::query()->count());
        $this->assertSame(80, (int) TenantSeatQuota::query()->find('01TENANTSEAT00000000000001')?->max_seats);
    }

    public function test_internal_seat_quota_sync_validates_payload(): void
    {
        config(['nexus.internal_token' => 'lab-internal-token']);

        $this->postJson('/api/v1/internal/billing/seat-quota', [
            'tenant_id' => 'ten-1',
            'max_seats' => 0,
        ], [
            'X-Nexus-Internal-Token' => 'lab-internal-token',
        ])->assertStatus(422);
    }
}
