<?php

declare(strict_types=1);

namespace App\Application\Billing;

use App\Domain\Billing\SubscriptionStatus;
use App\Models\BillingPlan;
use App\Models\TenantSubscription;
use App\Support\Billing\CoreSeatQuotaPusher;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

/** Subscribe/replace tenant plan. O(1) plan lookup + upsert by tenant_id unique. */
final class SubscribeTenantToPlanAction
{
    public function __construct(private readonly CoreSeatQuotaPusher $coreSeatQuotaPusher) {}

    public function execute(string $tenantId, string $planId, ?string $correlationId = null): TenantSubscription
    {
        $plan = BillingPlan::query()
            ->whereKey($planId)
            ->where('active', true)
            ->first();

        if ($plan === null) {
            throw new InvalidArgumentException('Active billing plan not found.');
        }

        // Security review finding (P1 #5): "check then create/update" without a lock let two
        // concurrent subscribe calls for the same tenant both see "no subscription yet" —
        // the unique(tenant_id) constraint then preserves data integrity, but the loser gets
        // an uncaught 500 instead of a clean, serialized upsert (exactly what the review
        // flagged). An existing row is now locked inside a transaction; a first-time race is
        // caught explicitly and turned into the equivalent update instead of surfacing as a
        // server error.
        $subscription = DB::transaction(function () use ($tenantId, $plan) {
            $subscription = TenantSubscription::query()
                ->where('tenant_id', $tenantId)
                ->lockForUpdate()
                ->first();

            if ($subscription === null) {
                try {
                    $subscription = TenantSubscription::query()->create([
                        'tenant_id' => $tenantId,
                        'billing_plan_id' => $plan->id,
                        'status' => SubscriptionStatus::Active,
                        'starts_at' => Date::now(),
                    ]);
                } catch (QueryException $e) {
                    if (! self::isUniqueViolation($e)) {
                        throw $e;
                    }
                    // Another request created it first — re-fetch (now lockable) and update.
                    $subscription = TenantSubscription::query()
                        ->where('tenant_id', $tenantId)
                        ->lockForUpdate()
                        ->firstOrFail();
                    $subscription->billing_plan_id = $plan->id;
                    $subscription->status = SubscriptionStatus::Active;
                    $subscription->starts_at = Date::now();
                    $subscription->ends_at = null;
                    $subscription->save();
                }
            } else {
                $subscription->billing_plan_id = $plan->id;
                $subscription->status = SubscriptionStatus::Active;
                $subscription->starts_at = Date::now();
                $subscription->ends_at = null;
                $subscription->save();
            }

            return $subscription->load('plan');
        });

        // ADR-NX-040 — best-effort Core mirror; never rolls back subscribe.
        $this->coreSeatQuotaPusher->push(
            $tenantId,
            (int) $plan->max_seats,
            $correlationId,
        );

        return $subscription;
    }

    private static function isUniqueViolation(QueryException $e): bool
    {
        return (string) $e->getCode() === '23000';
    }
}
