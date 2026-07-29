<?php

declare(strict_types=1);

namespace App\Application\Ticket;

use App\Domain\Ticket\TicketStatus;
use App\Events\TicketSlaBreached;
use App\Models\Ticket;
use Illuminate\Support\Facades\Date;
use RuntimeException;

/** RN-TI-001: marking breach always dispatches TicketSlaBreached. */
final class MarkTicketSlaBreachedAction
{
    public function execute(Ticket $ticket): Ticket
    {
        if ($ticket->status === TicketStatus::Closed) {
            throw new RuntimeException('Cannot breach a closed ticket.');
        }

        if ($ticket->status === TicketStatus::SlaBreached) {
            return $ticket;
        }

        $ticket->status = TicketStatus::SlaBreached;
        $ticket->sla_breached_at = Date::now();
        $ticket->save();

        TicketSlaBreached::dispatch($ticket);

        return $ticket;
    }
}
