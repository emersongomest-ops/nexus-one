<?php

declare(strict_types=1);

namespace App\Jobs;

use App\Models\AuthAuditEvent;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Date;

/**
 * Persist auth audit off the critical path (RNF-NX-004 G2).
 *
 * @see https://laravel.com/docs/13.x/queues#deferred-synchronous-dispatching
 */
final class RecordAuthAuditJob implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public readonly string $action,
        public readonly ?int $userId,
        public readonly string $ip,
    ) {}

    public function handle(): void
    {
        AuthAuditEvent::query()->create([
            'action' => $this->action,
            'user_id' => $this->userId,
            'ip' => $this->ip,
            'created_at' => Date::now(),
        ]);
    }

    /** testing → sync (phpunit); else → deferred after HTTP response. */
    public static function connectionForEnvironment(): string
    {
        return app()->environment('testing') ? 'sync' : 'deferred';
    }

    public static function dispatchDeferred(string $action, ?int $userId, string $ip): void
    {
        self::dispatch($action, $userId, $ip)
            ->onConnection(self::connectionForEnvironment());
    }
}
