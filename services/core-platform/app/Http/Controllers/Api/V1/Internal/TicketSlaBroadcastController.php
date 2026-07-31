<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Internal;

use App\Events\TicketSlaBreached;
use App\Http\Controllers\Controller;
use App\Http\Requests\Internal\TicketSlaBreachedRequest;
use Illuminate\Http\JsonResponse;

final class TicketSlaBroadcastController extends Controller
{
    public function store(TicketSlaBreachedRequest $request): JsonResponse
    {
        $tenantId = $request->string('tenant_id')->toString();
        $ticketId = $request->string('ticket_id')->toString();
        $status = $request->string('status')->toString();
        $correlationId = $request->input('correlation_id');

        event(new TicketSlaBreached(
            tenantId: $tenantId,
            ticketId: $ticketId,
            status: $status,
            correlationId: is_string($correlationId) ? $correlationId : null,
        ));

        return response()->json([
            'broadcasted' => true,
            'tenant_id' => $tenantId,
            'ticket_id' => $ticketId,
            'event' => 'ticket.sla_breached',
            'channels' => [
                'tenant.'.$tenantId.'.ticket.'.$ticketId,
                'tenant.'.$tenantId.'.ops',
            ],
        ], 202);
    }
}
