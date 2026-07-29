<?php

declare(strict_types=1);

namespace App\Http\Resources\V1;

use App\Models\Ticket;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Ticket */
final class TicketResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array{id: string, tenant_id: string, subject: string, status: string, sla_due_at: string|null, sla_breached_at: string|null}
     */
    public function toArray(Request $request): array
    {
        /** @var Ticket $ticket */
        $ticket = $this->resource;

        return [
            'id' => $ticket->id,
            'tenant_id' => $ticket->tenant_id,
            'subject' => $ticket->subject,
            'status' => $ticket->status->value,
            'created_by' => (int) $ticket->created_by,
            'sla_due_at' => $ticket->sla_due_at?->toIso8601String(),
            'sla_breached_at' => $ticket->sla_breached_at?->toIso8601String(),
        ];
    }
}
