<?php

declare(strict_types=1);

namespace App\Application\Auth;

use App\Domain\Shared\ErrorCode;
use App\Models\User;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;

final class ResetUserPasswordAction
{
    /**
     * @param  array{email: string, password: string, password_confirmation: string, token: string}  $input
     * @return array{ok: true}|array{ok: false, status: int, error: string, message: string}
     */
    public function execute(array $input): array
    {
        $status = Password::reset(
            $input,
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
            return ['ok' => true];
        }

        if ($status === Password::ResetThrottled) {
            return [
                'ok' => false,
                'status' => 429,
                'error' => ErrorCode::ResetThrottled->value,
                'message' => 'Too many reset attempts. Try again later.',
            ];
        }

        return [
            'ok' => false,
            'status' => 422,
            'error' => ErrorCode::InvalidResetToken->value,
            'message' => 'This password reset token is invalid.',
        ];
    }
}
