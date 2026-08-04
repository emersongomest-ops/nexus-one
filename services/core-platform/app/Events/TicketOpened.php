<?php

declare(strict_types=1);

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PresenceChannel;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/**
 * RN request: "sempre que um chamado for aberto, todos que têm como área o mesmo que o
 * chamado devem ser notificados". Broadcasts to the team's room (only members tagged with
 * that team can join it — see routes/channels.php) plus the general ops room for visibility.
 */
final class TicketOpened implements ShouldBroadcastNow
{
    use Dispatchable;
    use InteractsWithSockets;
    use SerializesModels;

    public function __construct(
        public readonly string $tenantId,
        public readonly string $ticketId,
        public readonly string $subject,
        public readonly ?string $team,
        public readonly ?string $area,
        public readonly ?string $correlationId = null,
    ) {}

    /**
     * @return array<int, PresenceChannel|PrivateChannel>
     */
    public function broadcastOn(): array
    {
        $channels = [
            new PrivateChannel('tenant.'.$this->tenantId.'.ops'),
        ];

        if ($this->team !== null && $this->team !== '') {
            $channels[] = new PrivateChannel('tenant.'.$this->tenantId.'.team.'.$this->team);
        }

        return $channels;
    }

    public function broadcastAs(): string
    {
        return 'ticket.opened';
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        return [
            'event' => 'ticket.opened',
            'tenant_id' => $this->tenantId,
            'ticket_id' => $this->ticketId,
            'subject' => $this->subject,
            'team' => $this->team,
            'area' => $this->area,
            'correlation_id' => $this->correlationId,
        ];
    }
}
