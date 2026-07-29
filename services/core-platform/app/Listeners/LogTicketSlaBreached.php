<?php

declare(strict_types=1);

namespace App\Listeners;

use App\Events\TicketSlaBreached;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Support\Facades\Log;

final class LogTicketSlaBreached implements ShouldQueue
{
    use InteractsWithQueue;

    public string $connection;

    public function __construct()
    {
        $this->connection = app()->environment('testing') ? 'sync' : 'deferred';
    }

    public function handle(TicketSlaBreached $event): void
    {
        Log::warning('ticket.sla_breached', [
            'ticket_id' => $event->ticket->id,
            'tenant_id' => $event->ticket->tenant_id,
        ]);
    }
}
