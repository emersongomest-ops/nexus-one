<?php

declare(strict_types=1);

namespace App\Application\Membership;

use App\Domain\Shared\MembershipRole;
use App\Domain\Shared\MembershipStatus;
use App\Events\MembershipInvited;
use App\Domain\Membership\MembershipAlreadyExistsException;
use App\Models\Concerns\BelongsToTenantScope;
use App\Models\TenantMembership;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * Invite / provision user on tenant (RN-CORE-005).
 * With password → active membership (login imediato). Without → invited + random password.
 */
final class InviteTenantMemberAction
{
    public function execute(
        string $tenantId,
        string $email,
        MembershipRole $role,
        ?string $password = null,
    ): TenantMembership {
        $email = Str::lower(trim($email));
        $activate = is_string($password) && $password !== '';

        $user = User::query()->where('email', $email)->first();

        if ($user === null) {
            $user = User::query()->create([
                'name' => Str::before($email, '@') ?: 'invited',
                'email' => $email,
                'password' => Hash::make($activate ? $password : Str::password(32)),
            ]);
        } elseif ($activate) {
            $user->forceFill([
                'password' => Hash::make($password),
            ])->save();
        }

        $status = $activate ? MembershipStatus::Active : MembershipStatus::Invited;

        $existing = TenantMembership::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
            ->where('tenant_id', $tenantId)
            ->where('user_id', $user->id)
            ->first();

        if ($existing !== null && $existing->status !== MembershipStatus::Suspended) {
            throw new MembershipAlreadyExistsException('Membership already exists for this user.');
        }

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
}
