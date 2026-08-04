<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Events\TicketOpened;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

/**
 * RN request: "sempre que um chamado for aberto, todos que têm como área o mesmo que o
 * chamado devem ser notificados" — ticket-intelligence calls this internal endpoint, which
 * broadcasts to the team's room (see TicketOpenedRoomAuthTest for who's allowed to join it).
 */
final class TicketOpenedBroadcastTest extends TestCase
{
    public function test_internal_ticket_opened_requires_token(): void
    {
        config(['nexus.internal_token' => 'lab-internal-token']);

        $this->postJson('/api/v1/internal/tickets/opened', [
            'tenant_id' => 'ten-1',
            'ticket_id' => 'tic-1',
            'subject' => 'Printer offline',
        ])->assertUnauthorized();
    }

    public function test_internal_ticket_opened_dispatches_event_with_team_room(): void
    {
        config(['nexus.internal_token' => 'lab-internal-token']);
        Event::fake([TicketOpened::class]);

        $this->postJson('/api/v1/internal/tickets/opened', [
            'tenant_id' => 'ten-demo',
            'ticket_id' => '01TICKET',
            'subject' => 'Printer offline',
            'team' => 'support',
            'area' => 'n1',
            'correlation_id' => 'corr-1',
        ], [
            'X-Nexus-Internal-Token' => 'lab-internal-token',
        ])
            ->assertStatus(202)
            ->assertJsonPath('broadcasted', true)
            ->assertJsonPath('event', 'ticket.opened')
            ->assertJsonFragment(['channels' => ['tenant.ten-demo.ops', 'tenant.ten-demo.team.support']]);

        Event::assertDispatched(TicketOpened::class, function (TicketOpened $event): bool {
            return $event->tenantId === 'ten-demo'
                && $event->ticketId === '01TICKET'
                && $event->team === 'support'
                && $event->area === 'n1'
                && $event->correlationId === 'corr-1'
                // ops room always; team room only when a team is set.
                && count($event->broadcastOn()) === 2;
        });
    }

    public function test_internal_ticket_opened_without_team_only_broadcasts_ops(): void
    {
        config(['nexus.internal_token' => 'lab-internal-token']);
        Event::fake([TicketOpened::class]);

        $this->postJson('/api/v1/internal/tickets/opened', [
            'tenant_id' => 'ten-demo',
            'ticket_id' => '01TICKET',
            'subject' => 'No team yet',
        ], [
            'X-Nexus-Internal-Token' => 'lab-internal-token',
        ])
            ->assertStatus(202)
            ->assertJsonFragment(['channels' => ['tenant.ten-demo.ops']]);

        Event::assertDispatched(TicketOpened::class, fn (TicketOpened $event): bool => count($event->broadcastOn()) === 1);
    }

    public function test_internal_ticket_opened_validates_payload(): void
    {
        config(['nexus.internal_token' => 'lab-internal-token']);

        $this->postJson('/api/v1/internal/tickets/opened', [
            'tenant_id' => 'ten-demo',
        ], [
            'X-Nexus-Internal-Token' => 'lab-internal-token',
        ])->assertStatus(422);
    }
}
