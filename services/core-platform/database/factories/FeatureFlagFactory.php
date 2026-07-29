<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Models\FeatureFlag;
use App\Models\Tenant;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<FeatureFlag>
 */
class FeatureFlagFactory extends Factory
{
    protected $model = FeatureFlag::class;

    public function definition(): array
    {
        return [
            'tenant_id' => Tenant::factory(),
            'key' => 'flag_'.fake()->unique()->slug(2),
            'enabled' => false,
        ];
    }
}
