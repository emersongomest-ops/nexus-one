<?php

declare(strict_types=1);

namespace App\Application\Membership;

use App\Domain\Membership\MembershipAlreadyExistsException;
use App\Domain\Membership\RoleCapExceededException;
use App\Domain\Membership\SeatLimitExceededException;
use App\Domain\Shared\MembershipRole;
use App\Domain\Shared\MembershipStatus;
use App\Events\MembershipInvited;
use App\Models\Concerns\BelongsToTenantScope;
use App\Models\TenantMembership;
use App\Models\User;
use App\Support\Authz\PlatformAbac;
use App\Support\Billing\SeatQuotaResolver;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * Include / provision user on tenant (RN-CORE-005 / RN-AUTH-004 / RN-BILL-003).
 * With password → active membership. Without → invited + random password.
 */
final class InviteTenantMemberAction
{
    public function __construct(
        private readonly PlatformAbac $abac,
        private readonly SeatQuotaResolver $seats,
    ) {}

    public function execute(
        User $actor,
        string $tenantId,
        string $email,
        MembershipRole $role,
        ?string $password = null,
        bool $grantPlatformSuper = false,
    ): TenantMembership {
        if (! $this->abac->canAssignMembershipRole($actor, $role)) {
            throw new RoleCapExceededException('Role exceeds actor ceiling (ADR-NX-011).');
        }

        if ($grantPlatformSuper && ! $this->abac->canGrantPlatformSuper($actor)) {
            throw new RoleCapExceededException('Only platform.super may grant platform.super.');
        }

        $email = Str::lower(trim($email));
        $activate = is_string($password) && $password !== '';

        $user = User::query()->where('email', $email)->first();

        $existing = null;
        if ($user !== null) {
            $existing = TenantMembership::query()
                ->withoutGlobalScope(BelongsToTenantScope::class)
                ->where('tenant_id', $tenantId)
                ->where('user_id', $user->id)
                ->first();

            if ($existing !== null && $existing->status !== MembershipStatus::Suspended) {
                throw new MembershipAlreadyExistsException('Membership already exists for this user.');
            }
        }

        if ($activate) {
            $this->assertSeatAvailable($tenantId);
        }

        if ($user === null) {
            $user = User::query()->create([
                'name' => Str::before($email, '@') ?: 'member',
                'email' => $email,
                'password' => Hash::make($activate ? $password : Str::password(32)),
                'is_platform_super' => $grantPlatformSuper,
                'platform_diagnostics' => $grantPlatformSuper,
            ]);
        } else {
            if ($activate) {
                $user->forceFill([
                    'password' => Hash::make($password),
                ])->save();
            }
            if ($grantPlatformSuper) {
                $user->forceFill([
                    'is_platform_super' => true,
                    'platform_diagnostics' => true,
                ])->save();
            }
        }

        $status = $activate ? MembershipStatus::Active : MembershipStatus::Invited;

        if ($existing !== null) {
            $existing->role = $role;
            $existing->status = $status;
            $existing->save();
            $membership = $existing->fresh(['user:id,name,email']) ?? $existing;
        } else {
            $membership = TenantMembership::query()->create([
                'tenant_id' => $tenantId,
                'user_id' => $user->id,
                'role' => $role,
                'status' => $status,
            ]);
            $membership->load('user:id,name,email');
        }

        MembershipInvited::dispatch($membership);

        return $membership;
    }

    private function assertSeatAvailable(string $tenantId): void
    {
        $max = $this->seats->maxSeatsForTenant($tenantId);
        $active = TenantMembership::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
            ->where('tenant_id', $tenantId)
            ->where('status', MembershipStatus::Active)
            ->count();

        if ($active >= $max) {
            throw new SeatLimitExceededException(
                "Active seat limit reached ({$active}/{$max}).",
            );
        }
    }
}
