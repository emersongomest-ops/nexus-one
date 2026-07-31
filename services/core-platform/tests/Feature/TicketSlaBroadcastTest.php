<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Events\TicketSlaBreached;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

final class TicketSlaBroadcastTest extends TestCase
{
    public function test_internal_sla_broadcast_requires_token(): void
    {
        config(['nexus.internal_token' => 'lab-internal-token']);

        $this->postJson('/api/v1/internal/tickets/sla-breached', [
            'tenant_id' => 'ten-1',
            'ticket_id' => 'tic-1',
            'status' => 'sla_breached',
        ])->assertUnauthorized();
    }

    public function test_internal_sla_broadcast_dispatches_event(): void
    {
        config(['nexus.internal_token' => 'lab-internal-token']);
        Event::fake([TicketSlaBreached::class]);

        $this->postJson('/api/v1/internal/tickets/sla-breached', [
            'tenant_id' => 'ten-demo',
            'ticket_id' => '01TICKET',
            'status' => 'sla_breached',
            'correlation_id' => 'corr-1',
        ], [
            'X-Nexus-Internal-Token' => 'lab-internal-token',
        ])
            ->assertStatus(202)
            ->assertJsonPath('broadcasted', true)
            ->assertJsonPath('event', 'ticket.sla_breached');

        Event::assertDispatched(TicketSlaBreached::class, function (TicketSlaBreached $event): bool {
            return $event->tenantId === 'ten-demo'
                && $event->ticketId === '01TICKET'
                && $event->status === 'sla_breached'
                && $event->correlationId === 'corr-1'
                && count($event->broadcastOn()) === 2;
        });
    }

    public function test_internal_sla_broadcast_validates_payload(): void
    {
        config(['nexus.internal_token' => 'lab-internal-token']);

        $this->postJson('/api/v1/internal/tickets/sla-breached', [
            'tenant_id' => 'ten-demo',
            'ticket_id' => '01TICKET',
            'status' => 'open',
        ], [
            'X-Nexus-Internal-Token' => 'lab-internal-token',
        ])->assertStatus(422);
    }
}
