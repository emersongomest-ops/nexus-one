<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Events\ConversationAiStream;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

final class ConversationAiBroadcastTest extends TestCase
{
    public function test_internal_conversation_ai_broadcast_requires_token(): void
    {
        config(['nexus.internal_token' => 'lab-internal-token']);

        $this->postJson('/api/v1/internal/ai/conversation-stream', [
            'tenant_id' => 'ten-1',
            'conversation_id' => 'conv-1',
            'phase' => 'meta',
        ])->assertUnauthorized();
    }

    public function test_internal_conversation_ai_broadcast_dispatches_event(): void
    {
        config(['nexus.internal_token' => 'lab-internal-token']);
        Event::fake([ConversationAiStream::class]);

        $this->postJson('/api/v1/internal/ai/conversation-stream', [
            'tenant_id' => 'ten-demo',
            'conversation_id' => 'conv-42',
            'phase' => 'token',
            'stream_id' => 'stream-1',
            'text' => 'oi',
            'correlation_id' => 'corr-1',
        ], [
            'X-Nexus-Internal-Token' => 'lab-internal-token',
        ])
            ->assertStatus(202)
            ->assertJsonPath('broadcasted', true)
            ->assertJsonPath('event', 'conversation.ai')
            ->assertJsonPath('phase', 'token');

        Event::assertDispatched(ConversationAiStream::class, function (ConversationAiStream $event): bool {
            return $event->tenantId === 'ten-demo'
                && $event->conversationId === 'conv-42'
                && $event->phase === 'token'
                && ($event->payload['text'] ?? null) === 'oi'
                && ($event->payload['stream_id'] ?? null) === 'stream-1'
                && count($event->broadcastOn()) === 1;
        });
    }

    public function test_internal_conversation_ai_broadcast_validates_phase(): void
    {
        config(['nexus.internal_token' => 'lab-internal-token']);

        $this->postJson('/api/v1/internal/ai/conversation-stream', [
            'tenant_id' => 'ten-demo',
            'conversation_id' => 'conv-1',
            'phase' => 'nope',
        ], [
            'X-Nexus-Internal-Token' => 'lab-internal-token',
        ])->assertStatus(422);
    }
}
