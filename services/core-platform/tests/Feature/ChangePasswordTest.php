<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

final class ChangePasswordTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_user_can_change_password_without_current(): void
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create([
            'password' => Hash::make('OldPass123!'),
        ]);
        TenantMembership::factory()->owner()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $user->id,
        ]);

        Sanctum::actingAs($user);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->patchJson('/api/v1/me/password', [
                'password' => 'NewPass123!',
                'password_confirmation' => 'NewPass123!',
            ])
            ->assertOk()
            ->assertJsonPath('ok', true);

        $user->refresh();
        $this->assertTrue(Hash::check('NewPass123!', $user->password));
    }

    public function test_change_password_rejects_unconfirmed_password(): void
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create([
            'password' => Hash::make('OldPass123!'),
        ]);
        TenantMembership::factory()->owner()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $user->id,
        ]);

        Sanctum::actingAs($user);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->patchJson('/api/v1/me/password', [
                'password' => 'NewPass123!',
                'password_confirmation' => 'Mismatch123!',
            ])
            ->assertStatus(422);
    }

    public function test_change_password_requires_auth(): void
    {
        $this->patchJson('/api/v1/me/password', [
            'password' => 'NewPass123!',
            'password_confirmation' => 'NewPass123!',
        ])->assertUnauthorized();
    }
}
