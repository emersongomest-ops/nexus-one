<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use App\Models\UserActivityEvent;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * RN request: avatar upload, CPF (encrypted, checksum-validated), and a real "readline igual
 * do Instagram" activity timeline on the account dropdown.
 */
final class ProfileAvatarCpfActivityTest extends TestCase
{
    use RefreshDatabase;

    public function test_owner_updates_name_and_valid_cpf(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->patchJson('/api/v1/me', ['name' => 'Ada Lovelace', 'cpf' => '111.444.777-35'])
            ->assertOk()
            ->assertJsonPath('name', 'Ada Lovelace')
            ->assertJsonPath('cpf', '11144477735');

        $owner->refresh();
        $this->assertSame('11144477735', $owner->cpf);
    }

    public function test_invalid_cpf_is_rejected(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->patchJson('/api/v1/me', ['name' => 'Ada', 'cpf' => '123.456.789-00'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('cpf');
    }

    public function test_all_repeated_digit_cpf_is_rejected(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->patchJson('/api/v1/me', ['name' => 'Ada', 'cpf' => '111.111.111-11'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('cpf');
    }

    public function test_cpf_is_stored_encrypted_not_plaintext(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->patchJson('/api/v1/me', ['name' => 'Ada', 'cpf' => '111.444.777-35'])
            ->assertOk();

        $raw = \Illuminate\Support\Facades\DB::table('users')->where('id', $owner->id)->value('cpf');
        $this->assertNotSame('11144477735', $raw, 'cpf column must not be plaintext at rest');
    }

    public function test_uploads_and_replaces_avatar(): void
    {
        Storage::fake('public');
        [$tenant, $owner] = $this->seedOwnerTenant();
        Sanctum::actingAs($owner);

        $first = UploadedFile::fake()->image('avatar.png', 200, 200)->size(100);
        $res = $this->withHeader('X-Tenant-Id', $tenant->id)
            ->post('/api/v1/me/avatar', ['avatar' => $first])
            ->assertOk();

        $owner->refresh();
        $this->assertNotNull($owner->avatar_path);
        Storage::disk('public')->assertExists($owner->avatar_path);
        $firstPath = $owner->avatar_path;

        // Uploading a second avatar must remove the first (no orphaned files).
        $second = UploadedFile::fake()->image('avatar2.png', 200, 200)->size(100);
        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->post('/api/v1/me/avatar', ['avatar' => $second])
            ->assertOk();

        $owner->refresh();
        $this->assertNotSame($firstPath, $owner->avatar_path);
        Storage::disk('public')->assertMissing($firstPath);
        Storage::disk('public')->assertExists($owner->avatar_path);
    }

    public function test_rejects_oversized_avatar(): void
    {
        Storage::fake('public');
        [$tenant, $owner] = $this->seedOwnerTenant();
        Sanctum::actingAs($owner);

        $tooBig = UploadedFile::fake()->image('avatar.png')->size(3 * 1024); // 3MB > 2MB cap

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->post('/api/v1/me/avatar', ['avatar' => $tooBig])
            ->assertStatus(422);
    }

    public function test_deletes_avatar(): void
    {
        Storage::fake('public');
        [$tenant, $owner] = $this->seedOwnerTenant();
        Sanctum::actingAs($owner);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->post('/api/v1/me/avatar', ['avatar' => UploadedFile::fake()->image('a.png')->size(100)])
            ->assertOk();
        $owner->refresh();
        $path = $owner->avatar_path;

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->deleteJson('/api/v1/me/avatar')
            ->assertOk()
            ->assertJsonPath('avatar_url', null);

        Storage::disk('public')->assertMissing($path);
    }

    public function test_login_appends_to_activity_timeline(): void
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create([
            'email' => 'timeline@example.com',
            'password' => Hash::make('SecretPass1!'),
        ]);
        TenantMembership::factory()->owner()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $user->id,
        ]);

        $this->postJson('/api/v1/auth/token', [
            'email' => 'timeline@example.com',
            'password' => 'SecretPass1!',
            'device_name' => 'phpunit',
        ])->assertOk();

        $this->assertDatabaseHas('user_activity_events', [
            'user_id' => $user->id,
            'type' => 'auth.login',
        ]);
    }

    public function test_activity_timeline_is_reverse_chronological_and_scoped_to_self(): void
    {
        [$tenant, $owner] = $this->seedOwnerTenant();
        $other = User::factory()->create();

        UserActivityEvent::record($owner->id, $tenant->id, 'auth.login', ['ip' => '1.1.1.1']);
        UserActivityEvent::record($owner->id, $tenant->id, 'membership.invited', ['role' => 'member']);
        UserActivityEvent::record($other->id, $tenant->id, 'auth.login', ['ip' => '9.9.9.9']);

        Sanctum::actingAs($owner);

        $res = $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/me/activity')
            ->assertOk();

        $types = $res->json('data.*.type');
        $this->assertSame(['membership.invited', 'auth.login'], $types);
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
