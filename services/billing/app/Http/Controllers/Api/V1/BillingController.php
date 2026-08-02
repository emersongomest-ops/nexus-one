<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Application\Billing\RecordUsageEventAction;
use App\Application\Billing\SubscribeTenantToPlanAction;
use App\Domain\Shared\ErrorCode;
use App\Http\Controllers\Controller;
use App\Http\Resources\V1\BillingPlanResource;
use App\Http\Resources\V1\TenantSubscriptionResource;
use App\Models\BillingPlan;
use App\Models\TenantSubscription;
use App\Support\Auth\AuthPrincipal;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;

final class BillingController extends Controller
{
    public function __construct(
        private readonly SubscribeTenantToPlanAction $subscribe,
        private readonly RecordUsageEventAction $recordUsage,
    ) {}

    public function plans(Request $request): AnonymousResourceCollection
    {
        $this->principal($request);

        return BillingPlanResource::collection(
            BillingPlan::query()->where('active', true)->orderBy('price_minor')->get(),
        );
    }

    public function showSubscription(Request $request): TenantSubscriptionResource|JsonResponse
    {
        $principal = $this->principal($request);

        $subscription = TenantSubscription::query()
            ->with('plan')
            ->where('tenant_id', $principal->tenantId)
            ->first();

        if ($subscription === null) {
            return response()->json([
                'message' => 'No subscription for tenant.',
                'error' => ErrorCode::SubscriptionNotFound->value,
            ], 404);
        }

        return new TenantSubscriptionResource($subscription);
    }

    public function storeSubscription(Request $request): JsonResponse
    {
        $principal = $this->requireManageBilling($request);

        $validated = $request->validate([
            'plan_id' => ['required', 'string', 'ulid'],
        ]);

        try {
            $subscription = $this->subscribe->execute(
                $principal->tenantId,
                $validated['plan_id'],
                $request->header('X-Correlation-Id'),
            );
        } catch (InvalidArgumentException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'error' => ErrorCode::ValidationFailed->value,
            ], 422);
        }

        return (new TenantSubscriptionResource($subscription))
            ->response()
            ->setStatusCode(201);
    }

    public function storeUsage(Request $request): JsonResponse
    {
        $principal = $this->requireManageBilling($request);

        $validated = $request->validate([
            'request_id' => ['required', 'string', 'max:64'],
            'meter' => ['required', 'string', 'max:64'],
            'units' => ['required', 'integer', 'min:1'],
            'meta' => ['sometimes', 'array'],
        ]);

        try {
            $event = $this->recordUsage->execute(
                tenantId: $principal->tenantId,
                requestId: $validated['request_id'],
                meter: $validated['meter'],
                units: (int) $validated['units'],
                meta: $validated['meta'] ?? null,
            );
        } catch (InvalidArgumentException $e) {
            throw ValidationException::withMessages(['usage' => $e->getMessage()]);
        }

        return response()->json([
            'id' => $event->id,
            'request_id' => $event->request_id,
            'meter' => $event->meter,
            'units' => $event->units,
            'recorded_at' => $event->recorded_at?->toIso8601String(),
        ], 201);
    }

    private function principal(Request $request): AuthPrincipal
    {
        $principal = AuthPrincipal::fromRequest($request);
        abort_if($principal === null, 401);

        return $principal;
    }

    private function requireManageBilling(Request $request): AuthPrincipal
    {
        $principal = $this->principal($request);

        if (! $principal->canManageBilling()) {
            abort(response()->json([
                'message' => 'Forbidden.',
                'error' => ErrorCode::Forbidden->value,
            ], 403));
        }

        return $principal;
    }
}
