<?php

declare(strict_types=1);

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PresenceChannel;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/** RN-TI-001: SLA breach reaches Reverb rooms (ticket + ops). */
final class TicketSlaBreached implements ShouldBroadcastNow
{
    use Dispatchable;
    use InteractsWithSockets;
    use SerializesModels;

    public function __construct(
        public readonly string $tenantId,
        public readonly string $ticketId,
        public readonly string $status,
        public readonly ?string $correlationId = null,
    ) {}

    /**
     * @return array<int, PresenceChannel|PrivateChannel>
     */
    public function broadcastOn(): array
    {
        return [
            new PresenceChannel('tenant.'.$this->tenantId.'.ticket.'.$this->ticketId),
            new PrivateChannel('tenant.'.$this->tenantId.'.ops'),
        ];
    }

    public function broadcastAs(): string
    {
        return 'ticket.sla_breached';
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        return [
            'event' => 'ticket.sla_breached',
            'tenant_id' => $this->tenantId,
            'ticket_id' => $this->ticketId,
            'status' => $this->status,
            'correlation_id' => $this->correlationId,
        ];
    }
}
