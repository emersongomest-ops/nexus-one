<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Events\TicketSlaBreached;
use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\Ticket;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

final class TicketApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_member_creates_and_lists_tickets(): void
    {
        [$tenant, $user] = $this->seedMember();
        Sanctum::actingAs($user);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/tickets', ['subject' => 'Printer offline'])
            ->assertCreated()
            ->assertJsonPath('subject', 'Printer offline')
            ->assertJsonPath('status', 'open');

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->getJson('/api/v1/tickets')
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_sla_breach_dispatches_domain_event(): void
    {
        Event::fake([TicketSlaBreached::class]);

        [$tenant, $user] = $this->seedMember();
        $ticket = Ticket::factory()->create([
            'tenant_id' => $tenant->id,
            'created_by' => $user->id,
        ]);

        Sanctum::actingAs($user);

        $this->withHeader('X-Tenant-Id', $tenant->id)
            ->postJson('/api/v1/tickets/'.$ticket->id.'/sla-breach')
            ->assertOk()
            ->assertJsonPath('status', 'sla_breached');

        Event::assertDispatched(TicketSlaBreached::class, function (TicketSlaBreached $e) use ($ticket): bool {
            return $e->ticket->id === $ticket->id;
        });
    }

    /**
     * @return array{0: Tenant, 1: User}
     */
    private function seedMember(): array
    {
        $tenant = Tenant::factory()->create();
        $user = User::factory()->create();
        TenantMembership::factory()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $user->id,
        ]);

        return [$tenant, $user];
    }
}
