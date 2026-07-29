<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Domain\Ticket\TicketStatus;
use App\Models\Tenant;
use App\Models\Ticket;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Date;

/**
 * @extends Factory<Ticket>
 */
class TicketFactory extends Factory
{
    protected $model = Ticket::class;

    public function definition(): array
    {
        return [
            'tenant_id' => Tenant::factory(),
            'created_by' => User::factory(),
            'subject' => fake()->sentence(4),
            'status' => TicketStatus::Open,
            'sla_due_at' => Date::now()->addHours(4),
            'sla_breached_at' => null,
        ];
    }
}
