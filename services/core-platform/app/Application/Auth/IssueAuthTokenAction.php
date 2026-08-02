<?php

declare(strict_types=1);

namespace App\Application\Auth;

use App\Domain\Auth\InvalidCredentialsException;
use App\Domain\Auth\MembershipRequiredException;
use App\Events\AuthTokenIssued;
use App\Models\User;
use App\Support\Tenant\TenantMembershipService;
use Illuminate\Support\Facades\Hash;

/**
 * Issue Sanctum token after credential + membership checks (RN-AUTH-001 / RN-CORE-005).
 * Time: O(1) user lookup + O(M) memberships with eager-loaded tenants (no N+1).
 *
 * @phpstan-type TenantRow array{id: string, name: string, slug: string, role: string}
 * @phpstan-type IssuedTokenPayload array{
 *     token: string,
 *     token_type: string,
 *     default_tenant_id: string,
 *     tenants: list<TenantRow>,
 *     user_id: int
 * }
 */
final class IssueAuthTokenAction
{
    public function __construct(
        private readonly TenantMembershipService $memberships,
    ) {}

    /**
     * @return IssuedTokenPayload
     */
    public function execute(
        string $email,
        string $password,
        string $deviceName,
        string $ip = '0.0.0.0',
    ): array {
        /** @var User|null $user */
        $user = User::query()->where('email', $email)->first();

        if ($user === null || ! Hash::check($password, $user->password)) {
            throw new InvalidCredentialsException('The provided credentials are incorrect.');
        }

        $tenants = $this->memberships->activeTenantsForUser((int) $user->id);

        if ($tenants->isEmpty() && ! (bool) $user->is_platform_super) {
            throw new MembershipRequiredException('Active tenant membership required.');
        }

        if ($tenants->isEmpty()) {
            throw new MembershipRequiredException('No active tenants available for platform.super.');
        }

        /** @var TenantRow $default */
        $default = $tenants->first();

        $payload = [
            'token' => $user->createToken($deviceName)->plainTextToken,
            'token_type' => 'Bearer',
            'default_tenant_id' => $default['id'],
            'tenants' => $tenants->all(),
            'user_id' => (int) $user->id,
        ];

        AuthTokenIssued::dispatch(
            userId: $payload['user_id'],
            ip: $ip,
            deviceName: $deviceName,
        );

        return $payload;
    }
}
