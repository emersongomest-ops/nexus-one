<?php

declare(strict_types=1);

namespace App\Application\Membership;

use App\Domain\Membership\CapabilityDeniedException;
use App\Domain\Membership\MembershipAlreadyExistsException;
use App\Domain\Membership\RoleCapExceededException;
use App\Domain\Membership\SeatLimitExceededException;
use App\Domain\Shared\MembershipRole;
use App\Domain\Shared\MembershipStatus;
use App\Domain\Shared\PermissionCapability;
use App\Events\MembershipInvited;
use App\Models\Concerns\BelongsToTenantScope;
use App\Models\PermissionProfile;
use App\Models\Team;
use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use App\Support\Authz\MembershipCapabilityChecker;
use App\Support\Authz\PlatformAbac;
use App\Support\Billing\SeatQuotaResolver;
use App\Support\Validation\Cpf;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * Include / provision user on tenant (RN-CORE-005 / RN-AUTH-004 / RN-BILL-003 / USR-01).
 * New user → name/cpf/password required by FormRequest; existing → membership only.
 */
final class InviteTenantMemberAction
{
    public function __construct(
        private readonly PlatformAbac $abac,
        private readonly SeatQuotaResolver $seats,
        private readonly MembershipCapabilityChecker $capabilities,
    ) {}

    public function execute(
        User $actor,
        string $tenantId,
        string $email,
        MembershipRole $role,
        ?string $password = null,
        bool $grantPlatformSuper = false,
        ?string $name = null,
        ?string $cpf = null,
        ?string $jobTitle = null,
        ?string $teamId = null,
        ?string $permissionProfileId = null,
    ): TenantMembership {
        if (! $this->abac->canAssignMembershipRole($actor, $role)) {
            throw new RoleCapExceededException('Role exceeds actor ceiling (ADR-NX-011).');
        }

        if ($grantPlatformSuper && ! $this->abac->canGrantPlatformSuper($actor)) {
            throw new RoleCapExceededException('Only platform.super may grant platform.super.');
        }

        // B3 R5-01 — role ceiling above already passed; if actor's OWN membership carries a
        // permission_profile, it must additionally grant team.manage (AND, never widens the
        // role ceiling — see PermissionCapability docblock).
        if (! $this->capabilities->allows($actor, $tenantId, PermissionCapability::TeamManage)) {
            throw new CapabilityDeniedException(
                'Your permission profile does not grant team.manage; cannot invite members.',
            );
        }

        $email = Str::lower(trim($email));
        $maxSeats = $this->seats->maxSeatsForTenant($tenantId);

        return DB::transaction(function () use (
            $actor,
            $tenantId,
            $email,
            $role,
            $password,
            $grantPlatformSuper,
            $maxSeats,
            $name,
            $cpf,
            $jobTitle,
            $teamId,
            $permissionProfileId,
        ) {
            Tenant::query()->whereKey($tenantId)->lockForUpdate()->firstOrFail();

            $user = User::query()->where('email', $email)->first();
            $isNewUser = $user === null;

            $existing = null;
            if (! $isNewUser) {
                $existing = TenantMembership::query()
                    ->withoutGlobalScope(BelongsToTenantScope::class)
                    ->where('tenant_id', $tenantId)
                    ->where('user_id', $user->id)
                    ->first();

                if ($existing !== null && $existing->status !== MembershipStatus::Suspended) {
                    throw new MembershipAlreadyExistsException('Membership already exists for this user.');
                }
            }

            // Existing accounts: password in payload is ignored (P0 anti-hijack).
            $activateNewUser = $isNewUser && is_string($password) && $password !== '';
            $activate = $isNewUser ? $activateNewUser : true;

            if ($activate) {
                $this->assertSeatAvailable($tenantId, $maxSeats);
            }

            if ($permissionProfileId !== null && $permissionProfileId !== '') {
                $this->assertProfileInTenant($permissionProfileId, $tenantId);
            }

            if ($teamId !== null && $teamId !== '') {
                $this->assertTeamInTenant($teamId, $tenantId);
            }

            if ($isNewUser) {
                $normalizedCpf = is_string($cpf) && trim($cpf) !== ''
                    ? Cpf::normalize($cpf)
                    : null;

                $user = User::query()->create([
                    'name' => trim((string) $name) !== ''
                        ? trim((string) $name)
                        : (Str::before($email, '@') ?: 'member'),
                    'email' => $email,
                    'password' => Hash::make($activateNewUser ? $password : Str::password(32)),
                    'cpf' => $normalizedCpf,
                    'job_title' => $jobTitle !== null && trim($jobTitle) !== '' ? trim($jobTitle) : null,
                    'is_platform_super' => $grantPlatformSuper,
                    'platform_diagnostics' => $grantPlatformSuper,
                ]);
            } else {
                $patch = [];
                if ($jobTitle !== null && trim($jobTitle) !== '') {
                    $patch['job_title'] = trim($jobTitle);
                }
                if ($grantPlatformSuper) {
                    $patch['is_platform_super'] = true;
                    $patch['platform_diagnostics'] = true;
                }
                if ($patch !== []) {
                    $user->forceFill($patch)->save();
                }
            }

            $status = $activate ? MembershipStatus::Active : MembershipStatus::Invited;

            if ($existing !== null) {
                $existing->role = $role;
                $existing->status = $status;
                if ($permissionProfileId !== null) {
                    $existing->permission_profile_id = $permissionProfileId !== ''
                        ? $permissionProfileId
                        : null;
                }
                $existing->save();
                $membership = $existing->fresh(['user:id,name,email,job_title', 'permissionProfile:id,name'])
                    ?? $existing;
            } else {
                $membership = TenantMembership::query()->create([
                    'tenant_id' => $tenantId,
                    'user_id' => $user->id,
                    'role' => $role,
                    'status' => $status,
                    'permission_profile_id' => $permissionProfileId !== null && $permissionProfileId !== ''
                        ? $permissionProfileId
                        : null,
                ]);
                $membership->load(['user:id,name,email,job_title', 'permissionProfile:id,name']);
            }

            if ($teamId !== null && $teamId !== '') {
                Team::query()->whereKey($teamId)->firstOrFail()
                    ->users()
                    ->syncWithoutDetaching([(int) $user->id]);
            }

            MembershipInvited::dispatch($membership);

            return $membership;
        });
    }

    private function assertSeatAvailable(string $tenantId, int $max): void
    {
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

    private function assertProfileInTenant(string $profileId, string $tenantId): void
    {
        $ok = PermissionProfile::query()
            ->whereKey($profileId)
            ->whereHas('tenants', fn ($q) => $q->where('tenants.id', $tenantId))
            ->exists();

        abort_unless($ok, 422, 'Permission profile not available in this tenant.');
    }

    private function assertTeamInTenant(string $teamId, string $tenantId): void
    {
        $ok = Team::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
            ->whereKey($teamId)
            ->where('tenant_id', $tenantId)
            ->exists();

        abort_unless($ok, 422, 'Team not found in this tenant.');
    }
}
