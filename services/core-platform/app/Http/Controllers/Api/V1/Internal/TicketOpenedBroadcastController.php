<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Internal;

use App\Events\TicketOpened;
use App\Http\Controllers\Controller;
use App\Http\Requests\Internal\TicketOpenedRequest;
use Illuminate\Http\JsonResponse;

final class TicketOpenedBroadcastController extends Controller
{
    public function store(TicketOpenedRequest $request): JsonResponse
    {
        $tenantId = $request->string('tenant_id')->toString();
        $ticketId = $request->string('ticket_id')->toString();
        $team = $request->filled('team') ? $request->string('team')->toString() : null;
        $correlationId = $request->input('correlation_id');

        event(new TicketOpened(
            tenantId: $tenantId,
            ticketId: $ticketId,
            subject: $request->string('subject')->toString(),
            team: $team,
            area: $request->filled('area') ? $request->string('area')->toString() : null,
            correlationId: is_string($correlationId) ? $correlationId : null,
        ));

        $channels = ['tenant.'.$tenantId.'.ops'];
        if ($team !== null) {
            $channels[] = 'tenant.'.$tenantId.'.team.'.$team;
        }

        return response()->json([
            'broadcasted' => true,
            'tenant_id' => $tenantId,
            'ticket_id' => $ticketId,
            'event' => 'ticket.opened',
            'channels' => $channels,
        ], 202);
    }
}
