<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Application\Auth\IssueAuthTokenAction;
use App\Application\Auth\RevokeCurrentAccessTokenAction;
use App\Domain\Auth\InvalidCredentialsException;
use App\Domain\Auth\MembershipRequiredException;
use App\Domain\Shared\ErrorCode;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\IssueTokenRequest;
use App\Http\Resources\V1\AuthTokenResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class AuthTokenController extends Controller
{
    public function __construct(
        private readonly IssueAuthTokenAction $issueToken,
        private readonly RevokeCurrentAccessTokenAction $revokeToken,
    ) {}

    public function store(IssueTokenRequest $request): AuthTokenResource|JsonResponse
    {
        try {
            $issued = $this->issueToken->execute(
                email: $request->string('email')->toString(),
                password: $request->string('password')->toString(),
                deviceName: $request->string('device_name')->toString(),
                ip: $request->ip() ?? '0.0.0.0',
            );
        } catch (InvalidCredentialsException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'error' => ErrorCode::InvalidCredentials->value,
            ], 401);
        } catch (MembershipRequiredException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'error' => ErrorCode::MembershipRequired->value,
            ], 403);
        }

        return new AuthTokenResource($issued);
    }

    public function destroy(Request $request): JsonResponse
    {
        /** @var User|null $user */
        $user = $request->user();
        $this->revokeToken->execute(
            user: $user,
            ip: $request->ip() ?? '0.0.0.0',
        );

        return response()->json([
            'message' => 'Logged out.',
        ]);
    }
}
