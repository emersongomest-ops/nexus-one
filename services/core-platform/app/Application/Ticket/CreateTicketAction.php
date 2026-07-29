<?php

declare(strict_types=1);

namespace App\Application\Ticket;

use App\Domain\Ticket\TicketStatus;
use App\Models\Ticket;
use Illuminate\Support\Facades\Date;

final class CreateTicketAction
{
    public function execute(string $tenantId, int $userId, string $subject): Ticket
    {
        return Ticket::query()->create([
            'tenant_id' => $tenantId,
            'created_by' => $userId,
            'subject' => trim($subject),
            'status' => TicketStatus::Open,
            'sla_due_at' => Date::now()->addHours(4),
        ]);
    }
}
