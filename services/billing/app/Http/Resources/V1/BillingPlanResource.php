<?php

declare(strict_types=1);

namespace App\Http\Resources\V1;

use App\Models\BillingPlan;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin BillingPlan */
final class BillingPlanResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array{id: string, code: string, name: string, price_minor: int, currency: string, interval: string, max_seats: int, features: array<string, mixed>}
     */
    public function toArray(Request $request): array
    {
        /** @var BillingPlan $plan */
        $plan = $this->resource;

        return [
            'id' => $plan->id,
            'code' => $plan->code,
            'name' => $plan->name,
            'price_minor' => (int) $plan->price_minor,
            'currency' => $plan->currency,
            'interval' => $plan->interval->value,
            'max_seats' => (int) $plan->max_seats,
            'features' => $plan->features ?? [],
        ];
    }
}
