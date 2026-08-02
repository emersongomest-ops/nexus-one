<?php

declare(strict_types=1);

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/** ADR-NX-028: DM sync to user private rooms (multi-device). */
final class ChatDmReceived implements ShouldBroadcastNow
{
    use Dispatchable;
    use InteractsWithSockets;
    use SerializesModels;

    /**
     * @param  list<string>  $targetUserIds
     * @param  array<string, mixed>  $message
     */
    public function __construct(
        public readonly string $tenantId,
        public readonly array $targetUserIds,
        public readonly array $message,
        public readonly ?string $correlationId = null,
    ) {}

    /**
     * @return array<int, PrivateChannel>
     */
    public function broadcastOn(): array
    {
        $channels = [];
        foreach (array_unique($this->targetUserIds) as $userId) {
            if ($userId === '') {
                continue;
            }
            $channels[] = new PrivateChannel(
                'tenant.'.$this->tenantId.'.user.'.$userId
            );
        }

        return $channels;
    }

    public function broadcastAs(): string
    {
        return 'chat.dm';
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        return [
            'event' => 'chat.dm',
            'tenant_id' => $this->tenantId,
            'correlation_id' => $this->correlationId,
            'message' => $this->message,
        ];
    }
}
