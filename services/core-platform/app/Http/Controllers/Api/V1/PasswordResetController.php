<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Shared\ErrorCode;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ForgotPasswordRequest;
use App\Http\Requests\Auth\ResetPasswordRequest;
use App\Models\User;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;

final class PasswordResetController extends Controller
{
    public function forgot(ForgotPasswordRequest $request): JsonResponse
    {
        $email = $request->string('email')->toString();
        /** @var User|null $user */
        $user = User::query()->where('email', $email)->first();

        // Always generic 200 — do not leak whether the email exists.
        $payload = [
            'message' => 'If an account exists for that email, a reset link will be sent.',
        ];

        if ($user !== null) {
            $token = Password::broker()->createToken($user);
            $user->sendPasswordResetNotification($token);

            if ($this->shouldExposeDebugResetUrl()) {
                $payload['debug_reset_url'] = $this->frontendResetUrl($user, $token);
            }
        }

        return response()->json($payload);
    }

    public function reset(ResetPasswordRequest $request): JsonResponse
    {
        $status = Password::reset(
            $request->only('email', 'password', 'password_confirmation', 'token'),
            function (User $user, string $password): void {
                $user->forceFill([
                    'password' => $password,
                    'remember_token' => Str::random(60),
                ])->save();

                $user->tokens()->delete();

                event(new PasswordReset($user));
            },
        );

        if ($status === Password::PasswordReset) {
            return response()->json([
                'message' => 'Password has been reset.',
            ]);
        }

        if ($status === Password::ResetThrottled) {
            return response()->json([
                'message' => 'Too many reset attempts. Try again later.',
                'error' => ErrorCode::ResetThrottled->value,
            ], 429);
        }

        return response()->json([
            'message' => 'This password reset token is invalid.',
            'error' => ErrorCode::InvalidResetToken->value,
        ], 422);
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
