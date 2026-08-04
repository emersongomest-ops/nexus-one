<?php

declare(strict_types=1);

namespace App\Application\Membership;

use App\Domain\Membership\LastOwnerRequiredException;
use App\Domain\Shared\MembershipRole;
use App\Domain\Shared\MembershipStatus;
use App\Events\MembershipRevoked;
use App\Models\Concerns\BelongsToTenantScope;
use App\Models\TenantMembership;
use App\Support\Tenant\TenantMembershipService;
use Illuminate\Support\Facades\DB;

/** Soft-revoke: status → suspended. Protects last active owner. */
final class RevokeTenantMembershipAction
{
    public function __construct(
        private readonly TenantMembershipService $memberships,
    ) {}

    public function execute(TenantMembership $membership): TenantMembership
    {
        // Security review finding (P1 #5): same check-then-act race as
        // UpdateTenantMembershipAction — two concurrent revokes of two different owners could
        // both see "2 left" and both succeed. Lock the row and re-count inside one transaction
        // so the second caller sees the real, post-revoke count.
        $revoked = DB::transaction(function () use ($membership) {
            /** @var TenantMembership $locked */
            $locked = TenantMembership::query()
                ->withoutGlobalScope(BelongsToTenantScope::class)
                ->whereKey($membership->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            if (
                $locked->role === MembershipRole::Owner
                && $locked->status === MembershipStatus::Active
                && $this->memberships->countActiveOwnersForUpdate($locked->tenant_id) <= 1
            ) {
                throw new LastOwnerRequiredException('Cannot revoke the last active owner.');
            }

            $locked->status = MembershipStatus::Suspended;
            $locked->save();

            return $locked;
        });

        $revoked->load('user:id,name,email');
        MembershipRevoked::dispatch($revoked);

        return $revoked;
    }
}
