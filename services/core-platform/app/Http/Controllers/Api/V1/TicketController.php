<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Application\Ticket\CreateTicketAction;
use App\Application\Ticket\MarkTicketSlaBreachedAction;
use App\Http\Controllers\Controller;
use App\Http\Resources\V1\TicketResource;
use App\Models\Concerns\BelongsToTenantScope;
use App\Models\Tenant;
use App\Models\Ticket;
use App\Support\Tenant\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;
use RuntimeException;

final class TicketController extends Controller
{
    public function __construct(
        private readonly CreateTicketAction $createTicket,
        private readonly MarkTicketSlaBreachedAction $markSlaBreached,
    ) {}

    public function index(): AnonymousResourceCollection
    {
        $tenant = $this->tenant();

        $tickets = Ticket::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
            ->where('tenant_id', $tenant->id)
            ->orderByDesc('created_at')
            ->limit(100)
            ->get();

        return TicketResource::collection($tickets);
    }

    public function store(Request $request): JsonResponse
    {
        $tenant = $this->tenant();
        $validated = $request->validate([
            'subject' => ['required', 'string', 'max:255'],
        ]);

        $user = $request->user();
        abort_if($user === null, 401);

        $ticket = $this->createTicket->execute(
            tenantId: $tenant->id,
            userId: (int) $user->id,
            subject: $validated['subject'],
        );

        return (new TicketResource($ticket))->response()->setStatusCode(201);
    }

    public function slaBreach(string $ticket): TicketResource|JsonResponse
    {
        $tenant = $this->tenant();
        $model = Ticket::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
            ->where('tenant_id', $tenant->id)
            ->whereKey($ticket)
            ->first();

        if ($model === null) {
            return response()->json(['message' => 'Ticket not found.', 'error' => 'TICKET_NOT_FOUND'], 404);
        }

        try {
            $updated = $this->markSlaBreached->execute($model);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage(), 'error' => 'TICKET_CLOSED'], 422);
        }

        return new TicketResource($updated);
    }

    private function tenant(): Tenant
    {
        $tenantId = TenantContext::id();
        abort_if($tenantId === null, 400);
        $tenant = Tenant::query()->findOrFail($tenantId);
        Gate::authorize('view', $tenant);

        return $tenant;
    }
}
