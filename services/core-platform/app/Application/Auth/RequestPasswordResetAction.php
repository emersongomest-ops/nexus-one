<?php

declare(strict_types=1);

namespace App\Application\Auth;

use App\Models\User;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;

/**
 * Request password reset without leaking account existence (RN-AUTH-001).
 * Notification delivery is queued (ShouldQueue) — O(1) request path.
 */
final class RequestPasswordResetAction
{
    /**
     * @return array{message: string, debug_reset_url?: string}
     */
    public function execute(string $email): array
    {
        /** @var User|null $user */
        $user = User::query()->where('email', $email)->first();

        $payload = [
            'message' => 'If an account exists for that email, a reset link will be sent.',
        ];

        if ($user === null) {
            return $payload;
        }

        $token = Password::broker()->createToken($user);
        $user->sendPasswordResetNotification($token);

        if ($this->shouldExposeDebugResetUrl()) {
            $payload['debug_reset_url'] = $this->frontendResetUrl($user, $token);
        }

        return $payload;
    }

    private function shouldExposeDebugResetUrl(): bool
    {
        if (! app()->environment(['local', 'testing'])) {
            return false;
        }

        return in_array(config('mail.default'), ['log', 'array'], true);
    }

    private function frontendResetUrl(User $user, string $token): string
    {
        $base = rtrim((string) config('nexus.frontend_url'), '/');

        return $base.'/reset-password?'.http_build_query([
            'token' => $token,
            'email' => $user->getEmailForPasswordReset(),
        ]);
    }
}
