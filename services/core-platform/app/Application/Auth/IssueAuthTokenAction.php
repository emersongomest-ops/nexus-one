<?php

declare(strict_types=1);

namespace App\Application\Auth;

use App\Domain\Auth\InvalidCredentialsException;
use App\Domain\Auth\IssuedAuthToken;
use App\Domain\Auth\MembershipRequiredException;
use App\Models\User;
use App\Support\Tenant\TenantMembershipService;
use Illuminate\Support\Facades\Hash;

/**
 * Issue Sanctum token after credential + membership checks (RN-AUTH-001 / RN-CORE-005).
 * Time: O(1) user lookup + O(M) memberships with eager-loaded tenants (no N+1).
 */
final class IssueAuthTokenAction
{
    public function __construct(
        private readonly TenantMembershipService $memberships,
    ) {}

    public function execute(string $email, string $password, string $deviceName): IssuedAuthToken
    {
        /** @var User|null $user */
        $user = User::query()->where('email', $email)->first();

        if ($user === null || ! Hash::check($password, $user->password)) {
            throw new InvalidCredentialsException('The provided credentials are incorrect.');
        }

        $tenants = $this->memberships->activeTenantsForUser((int) $user->id);

        if ($tenants->isEmpty()) {
            throw new MembershipRequiredException('Active tenant membership required.');
        }

        /** @var array{id: string, name: string, slug: string, role: string} $default */
        $default = $tenants->first();

        return new IssuedAuthToken(
            plainTextToken: $user->createToken($deviceName)->plainTextToken,
            defaultTenantId: $default['id'],
            tenants: $tenants->all(),
            userId: (int) $user->id,
        );
    }
}
