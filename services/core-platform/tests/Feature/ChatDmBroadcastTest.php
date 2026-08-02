<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Events\ChatDmReceived;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

final class ChatDmBroadcastTest extends TestCase
{
    public function test_internal_chat_dm_broadcast_requires_token(): void
    {
        config(['nexus.internal_token' => 'lab-internal-token']);

        $this->postJson('/api/v1/internal/chat/dm', [
            'tenant_id' => 'ten-1',
            'target_user_ids' => ['1', '2'],
            'message' => [
                'id' => 'm1',
                'from_user_id' => '1',
                'to_user_id' => '2',
                'body' => 'oi',
            ],
        ])->assertUnauthorized();
    }

    public function test_internal_chat_dm_broadcast_dispatches_event(): void
    {
        config(['nexus.internal_token' => 'lab-internal-token']);
        Event::fake([ChatDmReceived::class]);

        $this->postJson('/api/v1/internal/chat/dm', [
            'tenant_id' => 'ten-demo',
            'target_user_ids' => ['10', '20'],
            'correlation_id' => 'corr-dm',
            'message' => [
                'id' => 'msg-1',
                'from_user_id' => '10',
                'to_user_id' => '20',
                'body' => 'olá',
                'created_at' => 1_700_000_000_000,
                'batch_id' => 'batch-1',
                'audience' => 'direct',
            ],
        ], [
            'X-Nexus-Internal-Token' => 'lab-internal-token',
        ])
            ->assertStatus(202)
            ->assertJsonPath('broadcasted', true)
            ->assertJsonPath('event', 'chat.dm');

        Event::assertDispatched(ChatDmReceived::class, function (ChatDmReceived $event): bool {
            return $event->tenantId === 'ten-demo'
                && $event->targetUserIds === ['10', '20']
                && ($event->message['body'] ?? null) === 'olá'
                && count($event->broadcastOn()) === 2;
        });
    }

    public function test_internal_chat_dm_broadcast_validates_message(): void
    {
        config(['nexus.internal_token' => 'lab-internal-token']);

        $this->postJson('/api/v1/internal/chat/dm', [
            'tenant_id' => 'ten-demo',
            'target_user_ids' => ['1'],
            'message' => ['id' => 'x'],
        ], [
            'X-Nexus-Internal-Token' => 'lab-internal-token',
        ])->assertStatus(422);
    }
}
