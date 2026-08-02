<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Internal;

use App\Events\ChatDmReceived;
use App\Http\Controllers\Controller;
use App\Http\Requests\Internal\ChatDmBroadcastRequest;
use Illuminate\Http\JsonResponse;

final class ChatDmBroadcastController extends Controller
{
    public function store(ChatDmBroadcastRequest $request): JsonResponse
    {
        /** @var list<string> $targets */
        $targets = array_values(array_map(
            static fn ($id): string => (string) $id,
            $request->input('target_user_ids', []),
        ));
        $tenantId = $request->string('tenant_id')->toString();
        /** @var array<string, mixed> $message */
        $message = $request->input('message', []);
        $correlationId = $request->input('correlation_id');

        event(new ChatDmReceived(
            tenantId: $tenantId,
            targetUserIds: $targets,
            message: $message,
            correlationId: is_string($correlationId) ? $correlationId : null,
        ));

        $channels = array_map(
            static fn (string $uid): string => 'tenant.'.$tenantId.'.user.'.$uid,
            array_values(array_unique($targets)),
        );

        return response()->json([
            'broadcasted' => true,
            'tenant_id' => $tenantId,
            'event' => 'chat.dm',
            'channels' => $channels,
        ], 202);
    }
}
