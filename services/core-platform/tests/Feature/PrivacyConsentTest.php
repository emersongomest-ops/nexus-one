<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Http\Controllers\Api\V1\PrivacyConsentController;
use App\Models\PrivacyConsent;
use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

final class PrivacyConsentTest extends TestCase
{
    use RefreshDatabase;

    public function test_show_returns_not_accepted_by_default(): void
    {
        [$user, $tenant] = $this->member();

        Sanctum::actingAs($user);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/me/privacy-consent')
            ->assertOk()
            ->assertJsonPath('accepted', false)
            ->assertJsonPath('policy_version', PrivacyConsentController::POLICY_VERSION);
    }

    public function test_store_records_consent_and_show_reflects(): void
    {
        [$user, $tenant] = $this->member();

        Sanctum::actingAs($user);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/me/privacy-consent')
            ->assertCreated()
            ->assertJsonPath('accepted', true)
            ->assertJsonPath('policy_version', PrivacyConsentController::POLICY_VERSION);

        $this->assertDatabaseHas('privacy_consents', [
            'user_id' => $user->id,
            'policy_version' => PrivacyConsentController::POLICY_VERSION,
            'purpose' => PrivacyConsentController::PURPOSE,
        ]);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/me/privacy-consent')
            ->assertOk()
            ->assertJsonPath('accepted', true);

        $this->assertSame(1, PrivacyConsent::query()->where('user_id', $user->id)->count());

        // idempotent
        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/me/privacy-consent')
            ->assertCreated();
        $this->assertSame(1, PrivacyConsent::query()->where('user_id', $user->id)->count());
    }

    /** @return array{0: User, 1: Tenant} */
    private function member(): array
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create();
        TenantMembership::factory()->owner()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $user->id,
        ]);

        return [$user, $tenant];
    }
}
