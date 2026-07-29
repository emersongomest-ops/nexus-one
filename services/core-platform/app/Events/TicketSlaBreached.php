<?php

declare(strict_types=1);

namespace App\Events;

use App\Models\Ticket;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PresenceChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/** RN-TI-001 + RN-RT-001: SLA breach emits domain event and room broadcast. */
final class TicketSlaBreached implements ShouldBroadcast
{
    use Dispatchable;
    use InteractsWithSockets;
    use SerializesModels;

    public function __construct(public readonly Ticket $ticket) {}

    /**
     * @return array<int, PresenceChannel>
     */
    public function broadcastOn(): array
    {
        return [
            new PresenceChannel('tenant.'.$this->ticket->tenant_id.'.ticket.'.$this->ticket->id),
            new PresenceChannel('tenant.'.$this->ticket->tenant_id.'.ops'),
        ];
    }

    public function broadcastAs(): string
    {
        return 'ticket.sla_breached';
    }

    /**
     * @return array{ticket_id: string, tenant_id: string, status: string}
     */
    public function broadcastWith(): array
    {
        return [
            'ticket_id' => $this->ticket->id,
            'tenant_id' => $this->ticket->tenant_id,
            'status' => $this->ticket->status->value,
        ];
    }
}
