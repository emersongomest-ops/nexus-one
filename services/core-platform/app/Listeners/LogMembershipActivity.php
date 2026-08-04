<?php

declare(strict_types=1);

namespace App\Listeners;

use App\Events\MembershipInvited;
use App\Events\MembershipRevoked;
use App\Models\UserActivityEvent;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Support\Facades\Log;

final class LogMembershipActivity implements ShouldQueue
{
    use InteractsWithQueue;

    public string $connection;

    public function __construct()
    {
        $this->connection = app()->environment('testing') ? 'sync' : 'deferred';
    }

    public function handle(MembershipInvited|MembershipRevoked $event): void
    {
        $membership = $event->membership;
        $action = $event instanceof MembershipInvited ? 'membership.invited' : 'membership.revoked';

        Log::info($action, [
            'membership_id' => $membership->id,
            'tenant_id' => $membership->tenant_id,
            'user_id' => $membership->user_id,
            'role' => $membership->role->value,
            'status' => $membership->status->value,
        ]);

        UserActivityEvent::record(
            (int) $membership->user_id,
            $membership->tenant_id,
            $action,
            ['role' => $membership->role->value, 'status' => $membership->status->value],
        );
    }
}
