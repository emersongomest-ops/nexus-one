<?php

declare(strict_types=1);

namespace App\Http\Resources\V1;

use App\Models\TenantSubscription;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin TenantSubscription */
final class TenantSubscriptionResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array{id: string, tenant_id: string, status: string, plan: array<string, mixed>|null}
     */
    public function toArray(Request $request): array
    {
        /** @var TenantSubscription $sub */
        $sub = $this->resource;

        return [
            'id' => $sub->id,
            'tenant_id' => $sub->tenant_id,
            'status' => $sub->status->value,
            'starts_at' => $sub->starts_at?->toIso8601String(),
            'plan' => $sub->relationLoaded('plan') && $sub->plan !== null
                ? (new BillingPlanResource($sub->plan))->toArray($request)
                : null,
        ];
    }
}
