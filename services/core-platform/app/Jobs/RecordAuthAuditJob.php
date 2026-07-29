<?php

declare(strict_types=1);

namespace App\Jobs;

use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;

/**
 * Placeholder async fan-out after auth-sensitive ops (queue worker).
 * Reset mail itself uses QueuedResetPasswordNotification (ShouldQueue).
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
        Log::info('auth.audit', [
            'action' => $this->action,
            'user_id' => $this->userId,
            'ip' => $this->ip,
        ]);
    }
}
