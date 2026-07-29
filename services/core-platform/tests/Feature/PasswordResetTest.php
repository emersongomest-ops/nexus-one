<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use App\Notifications\QueuedResetPasswordNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Tests\TestCase;

final class PasswordResetTest extends TestCase
{
    use RefreshDatabase;

    public function test_forgot_password_returns_generic_success_for_unknown_email(): void
    {
        Notification::fake();

        $this->postJson('/api/v1/auth/forgot-password', [
            'email' => 'missing@example.com',
        ])
            ->assertOk()
            ->assertJsonPath('message', 'If an account exists for that email, a reset link will be sent.');

        Notification::assertNothingSent();
    }

    public function test_forgot_password_sends_reset_notification_for_existing_user(): void
    {
        Notification::fake();

        $user = User::factory()->create([
            'email' => 'agent@example.com',
        ]);

        $response = $this->postJson('/api/v1/auth/forgot-password', [
            'email' => $user->email,
        ])->assertOk();

        Notification::assertSentTo($user, QueuedResetPasswordNotification::class);
        $response->assertJsonStructure(['debug_reset_url']);
        $this->assertStringContainsString('/reset-password?', (string) $response->json('debug_reset_url'));
    }

    public function test_forgot_password_hides_debug_url_outside_log_mailer(): void
    {
        Notification::fake();
        config(['mail.default' => 'smtp']);

        $user = User::factory()->create([
            'email' => 'agent@example.com',
        ]);

        $this->postJson('/api/v1/auth/forgot-password', [
            'email' => $user->email,
        ])
            ->assertOk()
            ->assertJsonMissingPath('debug_reset_url');
    }

    public function test_reset_password_updates_credentials_and_allows_login(): void
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create([
            'email' => 'agent@example.com',
            'password' => 'old-secret-123',
        ]);
        TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $user->id,
        ]);

        $token = Password::broker()->createToken($user);

        $this->postJson('/api/v1/auth/reset-password', [
            'email' => $user->email,
            'token' => $token,
            'password' => 'new-secret-456',
            'password_confirmation' => 'new-secret-456',
        ])
            ->assertOk()
            ->assertJsonPath('message', 'Password has been reset.');

        $user->refresh();
        $this->assertTrue(Hash::check('new-secret-456', $user->password));

        $this->postJson('/api/v1/auth/token', [
            'email' => $user->email,
            'password' => 'new-secret-456',
            'device_name' => 'phpunit',
        ])
            ->assertOk()
            ->assertJsonPath('default_tenant_id', $tenant->id);
    }

    public function test_reset_password_rejects_invalid_token(): void
    {
        $user = User::factory()->create([
            'email' => 'agent@example.com',
        ]);

        $this->postJson('/api/v1/auth/reset-password', [
            'email' => $user->email,
            'token' => 'invalid-token',
            'password' => 'new-secret-456',
            'password_confirmation' => 'new-secret-456',
        ])
            ->assertStatus(422)
            ->assertJsonPath('error', 'INVALID_RESET_TOKEN');
    }
}
