<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Domain\Billing\SubscriptionStatus;
use App\Models\BillingPlan;
use App\Models\Tenant;
use App\Models\TenantSubscription;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Date;

/**
 * @extends Factory<TenantSubscription>
 */
class TenantSubscriptionFactory extends Factory
{
    protected $model = TenantSubscription::class;

    public function definition(): array
    {
        return [
            'tenant_id' => Tenant::factory(),
            'billing_plan_id' => BillingPlan::factory(),
            'status' => SubscriptionStatus::Active,
            'starts_at' => Date::now(),
            'ends_at' => null,
        ];
    }
}
