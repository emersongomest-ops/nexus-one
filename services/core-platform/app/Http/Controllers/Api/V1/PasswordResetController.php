<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Application\Auth\RequestPasswordResetAction;
use App\Application\Auth\ResetUserPasswordAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ForgotPasswordRequest;
use App\Http\Requests\Auth\ResetPasswordRequest;
use Illuminate\Http\JsonResponse;

final class PasswordResetController extends Controller
{
    public function __construct(
        private readonly RequestPasswordResetAction $requestReset,
        private readonly ResetUserPasswordAction $resetPassword,
    ) {}

    public function forgot(ForgotPasswordRequest $request): JsonResponse
    {
        return response()->json(
            $this->requestReset->execute($request->string('email')->toString()),
        );
    }

    public function reset(ResetPasswordRequest $request): JsonResponse
    {
        $result = $this->resetPassword->execute(
            $request->only('email', 'password', 'password_confirmation', 'token'),
        );

        if ($result['ok'] === true) {
            return response()->json([
                'message' => 'Password has been reset.',
            ]);
        }

        return response()->json([
            'message' => $result['message'],
            'error' => $result['error'],
        ], $result['status']);
    }
}
