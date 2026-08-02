<?php

declare(strict_types=1);

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PresenceChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/** ADR-NX-027: AI stream fan-out to conversation Reverb room. */
final class ConversationAiStream implements ShouldBroadcastNow
{
    use Dispatchable;
    use InteractsWithSockets;
    use SerializesModels;

    /**
     * @param  array<string, mixed>  $payload
     */
    public function __construct(
        public readonly string $tenantId,
        public readonly string $conversationId,
        public readonly string $phase,
        public readonly array $payload = [],
    ) {}

    /**
     * @return array<int, PresenceChannel>
     */
    public function broadcastOn(): array
    {
        return [
            new PresenceChannel(
                'tenant.'.$this->tenantId.'.conversation.'.$this->conversationId
            ),
        ];
    }

    public function broadcastAs(): string
    {
        return 'conversation.ai';
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        return array_merge([
            'event' => 'conversation.ai',
            'phase' => $this->phase,
            'tenant_id' => $this->tenantId,
            'conversation_id' => $this->conversationId,
            'room' => 'tenant.'.$this->tenantId.'.conversation.'.$this->conversationId,
        ], $this->payload);
    }
}
