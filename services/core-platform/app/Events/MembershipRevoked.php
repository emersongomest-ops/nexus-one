<?php

declare(strict_types=1);

namespace App\Events;

use App\Models\TenantMembership;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

final class MembershipRevoked
{
    use Dispatchable;
    use SerializesModels;

    public function __construct(public readonly TenantMembership $membership) {}
}
