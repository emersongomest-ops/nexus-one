<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Internal;

use App\Events\ConversationAiStream;
use App\Http\Controllers\Controller;
use App\Http\Requests\Internal\ConversationAiStreamRequest;
use Illuminate\Http\JsonResponse;

final class ConversationAiBroadcastController extends Controller
{
    public function store(ConversationAiStreamRequest $request): JsonResponse
    {
        $tenantId = $request->string('tenant_id')->toString();
        $conversationId = $request->string('conversation_id')->toString();
        $phase = $request->string('phase')->toString();

        $payload = array_filter([
            'stream_id' => $request->input('stream_id'),
            'correlation_id' => $request->input('correlation_id'),
            'text' => $request->input('text'),
            'answer' => $request->input('answer'),
            'title' => $request->input('title'),
            'message' => $request->input('message'),
            'error' => $request->input('error'),
        ], static fn ($v) => is_string($v) && $v !== '');

        event(new ConversationAiStream(
            tenantId: $tenantId,
            conversationId: $conversationId,
            phase: $phase,
            payload: $payload,
        ));

        return response()->json([
            'broadcasted' => true,
            'tenant_id' => $tenantId,
            'conversation_id' => $conversationId,
            'phase' => $phase,
            'event' => 'conversation.ai',
            'channels' => [
                'tenant.'.$tenantId.'.conversation.'.$conversationId,
            ],
        ], 202);
    }
}
