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
use App\Models\Concerns\BelongsToTenantScope;
use App\Models\Tenant;
use App\Models\TenantSubscription;
use App\Support\Tenant\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;

final class BillingController extends Controller
{
    public function __construct(
        private readonly SubscribeTenantToPlanAction $subscribe,
        private readonly RecordUsageEventAction $recordUsage,
    ) {}

    public function plans(): AnonymousResourceCollection
    {
        $this->requireTenantMembership();

        return BillingPlanResource::collection(
            BillingPlan::query()->where('active', true)->orderBy('price_minor')->get(),
        );
    }

    public function showSubscription(): TenantSubscriptionResource|JsonResponse
    {
        $tenant = $this->requireTenantMembership();

        $subscription = TenantSubscription::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
            ->with('plan')
            ->where('tenant_id', $tenant->id)
            ->first();

        if ($subscription === null) {
            return response()->json([
                'message' => 'No subscription for tenant.',
                'error' => 'SUBSCRIPTION_NOT_FOUND',
            ], 404);
        }

        return new TenantSubscriptionResource($subscription);
    }

    public function storeSubscription(Request $request): JsonResponse
    {
        $tenant = $this->requireManageBilling();

        $validated = $request->validate([
            'plan_id' => ['required', 'string', 'ulid'],
        ]);

        try {
            $subscription = $this->subscribe->execute($tenant->id, $validated['plan_id']);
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
        $tenant = $this->requireManageBilling();

        $validated = $request->validate([
            'request_id' => ['required', 'string', 'max:64'],
            'meter' => ['required', 'string', 'max:64'],
            'units' => ['required', 'integer', 'min:1'],
            'meta' => ['sometimes', 'array'],
        ]);

        try {
            $event = $this->recordUsage->execute(
                tenantId: $tenant->id,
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

    private function requireTenantMembership(): Tenant
    {
        $tenantId = TenantContext::id();
        abort_if($tenantId === null, 400);
        $tenant = Tenant::query()->findOrFail($tenantId);
        Gate::authorize('view', $tenant);

        return $tenant;
    }

    private function requireManageBilling(): Tenant
    {
        $tenantId = TenantContext::id();
        abort_if($tenantId === null, 400);
        $tenant = Tenant::query()->findOrFail($tenantId);
        Gate::authorize('manageMembers', $tenant);

        return $tenant;
    }
}
