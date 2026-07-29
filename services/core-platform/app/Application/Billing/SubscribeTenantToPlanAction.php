<?php

declare(strict_types=1);

namespace App\Application\Billing;

use App\Domain\Billing\SubscriptionStatus;
use App\Models\BillingPlan;
use App\Models\Concerns\BelongsToTenantScope;
use App\Models\TenantSubscription;
use Illuminate\Support\Facades\Date;
use InvalidArgumentException;

/** Subscribe/replace tenant plan. O(1) plan lookup + upsert by tenant_id unique. */
final class SubscribeTenantToPlanAction
{
    public function execute(string $tenantId, string $planId): TenantSubscription
    {
        $plan = BillingPlan::query()
            ->whereKey($planId)
            ->where('active', true)
            ->first();

        if ($plan === null) {
            throw new InvalidArgumentException('Active billing plan not found.');
        }

        $subscription = TenantSubscription::query()
            ->withoutGlobalScope(BelongsToTenantScope::class)
            ->where('tenant_id', $tenantId)
            ->first();

        if ($subscription === null) {
            $subscription = TenantSubscription::query()->create([
                'tenant_id' => $tenantId,
                'billing_plan_id' => $plan->id,
                'status' => SubscriptionStatus::Active,
                'starts_at' => Date::now(),
            ]);
        } else {
            $subscription->billing_plan_id = $plan->id;
            $subscription->status = SubscriptionStatus::Active;
            $subscription->starts_at = Date::now();
            $subscription->ends_at = null;
            $subscription->save();
        }

        return $subscription->load('plan');
    }
}
