<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Domain\Billing\PlanInterval;
use App\Models\BillingPlan;
use Illuminate\Database\Seeder;

final class BillingPlanSeeder extends Seeder
{
    public function run(): void
    {
        $plans = [
            [
                'code' => 'starter',
                'name' => 'Starter',
                'price_minor' => 9900,
                'currency' => 'BRL',
                'interval' => PlanInterval::Monthly,
                'active' => true,
            ],
            [
                'code' => 'pro',
                'name' => 'Pro',
                'price_minor' => 29900,
                'currency' => 'BRL',
                'interval' => PlanInterval::Monthly,
                'active' => true,
            ],
        ];

        foreach ($plans as $plan) {
            BillingPlan::query()->updateOrCreate(
                ['code' => $plan['code']],
                $plan,
            );
        }
    }
}
