<?php

declare(strict_types=1);

namespace App\Application\Membership;

use App\Domain\Membership\LastOwnerRequiredException;
use App\Domain\Shared\MembershipRole;
use App\Domain\Shared\MembershipStatus;
use App\Events\MembershipRevoked;
use App\Models\TenantMembership;
use App\Support\Tenant\TenantMembershipService;

/** Soft-revoke: status → suspended. Protects last active owner. */
final class RevokeTenantMembershipAction
{
    public function __construct(
        private readonly TenantMembershipService $memberships,
    ) {}

    public function execute(TenantMembership $membership): TenantMembership
    {
        if (
            $membership->role === MembershipRole::Owner
            && $membership->status === MembershipStatus::Active
            && $this->memberships->countActiveOwners($membership->tenant_id) <= 1
        ) {
            throw new LastOwnerRequiredException('Cannot revoke the last active owner.');
        }

        $membership->status = MembershipStatus::Suspended;
        $membership->save();
        $membership->load('user:id,name,email');

        MembershipRevoked::dispatch($membership);

        return $membership;
    }
}
