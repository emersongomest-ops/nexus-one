<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Domain\Billing\PlanInterval;
use App\Models\BillingPlan;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<BillingPlan>
 */
class BillingPlanFactory extends Factory
{
    protected $model = BillingPlan::class;

    public function definition(): array
    {
        return [
            'code' => fake()->unique()->slug(2),
            'name' => fake()->words(2, true),
            'price_minor' => 9900,
            'currency' => 'BRL',
            'interval' => PlanInterval::Monthly,
            'active' => true,
        ];
    }

    public function starter(): static
    {
        return $this->state(fn (): array => [
            'code' => 'starter',
            'name' => 'Starter',
            'price_minor' => 9900,
        ]);
    }

    public function pro(): static
    {
        return $this->state(fn (): array => [
            'code' => 'pro',
            'name' => 'Pro',
            'price_minor' => 29900,
        ]);
    }
}
