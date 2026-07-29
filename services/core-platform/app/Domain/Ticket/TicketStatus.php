<?php

declare(strict_types=1);

namespace App\Domain\Ticket;

enum TicketStatus: string
{
    case Open = 'open';
    case SlaBreached = 'sla_breached';
    case Closed = 'closed';
}
