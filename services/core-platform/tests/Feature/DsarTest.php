<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Domain\Shared\MembershipStatus;
use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

final class DsarTest extends TestCase
{
    use RefreshDatabase;

    public function test_export_returns_subject_snapshot(): void
    {
        [$user, $tenant] = $this->member();
        Sanctum::actingAs($user);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/me/data-export')
            ->assertOk()
            ->assertJsonPath('subject.user_id', $user->id)
            ->assertJsonPath('subject.email', $user->email)
            ->assertJsonStructure(['exported_at', 'subject', 'memberships', 'privacy_consents', 'notes']);
    }

    public function test_erasure_requires_confirm_and_anonymizes(): void
    {
        [$user, $tenant] = $this->member();
        $user->forceFill([
            'notes_internal' => 'secret-note',
            'support_pin' => '9988',
        ])->save();
        Sanctum::actingAs($user);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/me/erasure', [])
            ->assertStatus(422)
            ->assertJsonPath('error', 'CONFIRMATION_REQUIRED');

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/me/erasure', ['confirm' => true])
            ->assertOk()
            ->assertJsonPath('core_erased', true)
            // No satellite URL is configured in the test env, so none can confirm — the
            // response must say "partial", never claim full erasure it didn't verify.
            ->assertJsonPath('satellites_complete', false)
            ->assertJsonPath('status', 'partial')
            ->assertJsonPath('satellites.notification.status', 'skipped')
            ->assertJsonPath('satellites.ai_gateway.status', 'skipped')
            ->assertJsonPath('satellites.ticket_intelligence.status', 'skipped')
            ->assertJsonPath('satellites.billing.status', 'skipped')
            ->assertJsonPath('satellites.customer_experience.status', 'skipped')
            ->assertJsonPath('satellites.knowledge_intelligence.status', 'skipped')
            ->assertJsonPath('satellites.analytics.status', 'skipped')
            ->assertJsonPath('satellites.workflow_engine.status', 'skipped');

        $user->refresh();
        $this->assertSame('Erased User', $user->name);
        $this->assertSame("erased+{$user->id}@erased.local", $user->email);
        $this->assertNull($user->notes_internal);
        $this->assertNull($user->support_pin);
        $this->assertFalse($user->is_platform_super);

        $membership = TenantMembership::query()->where('user_id', $user->id)->first();
        $this->assertSame(MembershipStatus::Suspended, $membership?->status);
    }

    /** @return array{0: User, 1: Tenant} */
    private function member(): array
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create([
            'email' => 'dsar@example.com',
            'name' => 'DSAR Subject',
        ]);
        TenantMembership::factory()->owner()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $user->id,
        ]);

        return [$user, $tenant];
    }
}
