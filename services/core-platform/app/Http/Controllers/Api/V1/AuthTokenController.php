<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Shared\ErrorCode;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\IssueTokenRequest;
use App\Models\User;
use App\Support\Tenant\TenantMembershipService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\PersonalAccessToken;

final class AuthTokenController extends Controller
{
    public function __construct(
        private readonly TenantMembershipService $memberships,
    ) {}

    public function store(IssueTokenRequest $request): JsonResponse
    {
        /** @var User|null $user */
        $user = User::query()->where('email', $request->string('email')->toString())->first();

        if ($user === null || ! Hash::check($request->string('password')->toString(), $user->password)) {
            return response()->json([
                'message' => 'The provided credentials are incorrect.',
                'error' => ErrorCode::InvalidCredentials->value,
            ], 401);
        }

        $tenants = $this->memberships->activeTenantsForUser((int) $user->id);

        if ($tenants->isEmpty()) {
            return response()->json([
                'message' => 'Active tenant membership required.',
                'error' => ErrorCode::MembershipRequired->value,
            ], 403);
        }

        /** @var array{id: string, name: string, slug: string, role: string} $default */
        $default = $tenants->first();

        return response()->json([
            'token' => $user->createToken($request->string('device_name')->toString())->plainTextToken,
            'token_type' => 'Bearer',
            'default_tenant_id' => $default['id'],
            'tenants' => $tenants->all(),
        ]);
    }

    public function destroy(Request $request): JsonResponse
    {
        $token = $request->user()?->currentAccessToken();

        if ($token instanceof PersonalAccessToken) {
            $token->delete();
        }

        return response()->json([
            'message' => 'Logged out.',
        ]);
    }
}
