<?php

declare(strict_types=1);

namespace App\Listeners;

use App\Events\AuthTokenIssued;
use App\Events\AuthTokenRevoked;
use App\Models\UserActivityEvent;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Support\Facades\Log;

/**
 * Structured auth audit via Laravel queued listener (RNF-NX-004 G2).
 *
 * @see https://laravel.com/docs/13.x/events#queued-event-listeners
 * @see https://laravel.com/docs/13.x/queues#deferred-synchronous-dispatching
 */
final class LogAuthTokenActivity implements ShouldQueue
{
    use InteractsWithQueue;

    public string $connection;

    public function __construct()
    {
        $this->connection = app()->environment('testing') ? 'sync' : 'deferred';
    }

    public function handle(AuthTokenIssued|AuthTokenRevoked $event): void
    {
        if ($event instanceof AuthTokenIssued) {
            Log::info('auth.token.issued', [
                'user_id' => $event->userId,
                'ip' => $event->ip,
                'device_name' => $event->deviceName,
            ]);
            // RN request: user-facing activity timeline (see UserActivityEvent). Kept
            // alongside the structured Log call above, not instead of it — ops still wants
            // the log stream regardless of whether the DB write below succeeds.
            UserActivityEvent::record($event->userId, null, 'auth.login', [
                'ip' => $event->ip,
                'device_name' => $event->deviceName,
            ]);

            return;
        }

        Log::info('auth.token.revoked', [
            'user_id' => $event->userId,
            'ip' => $event->ip,
        ]);
        UserActivityEvent::record($event->userId, null, 'auth.logout', [
            'ip' => $event->ip,
        ]);
    }
}
