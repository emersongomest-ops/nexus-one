<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Domain\Shared\PermissionCapability;
use App\Domain\Shared\PermissionProfileScope;
use App\Models\PermissionProfile;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<PermissionProfile>
 */
class PermissionProfileFactory extends Factory
{
    protected $model = PermissionProfile::class;

    public function definition(): array
    {
        return [
            'name' => $this->faker->words(3, true),
            'description' => $this->faker->sentence(),
            'scope' => PermissionProfileScope::Tenant,
            'owner_tenant_id' => Tenant::factory(),
            'created_by_user_id' => User::factory(),
            'grants_platform_super' => false,
            'visible_to_client' => false,
            'capabilities' => [PermissionCapability::TicketsManage->value],
        ];
    }

    public function platform(): static
    {
        return $this->state(fn (): array => [
            'scope' => PermissionProfileScope::Platform,
            'owner_tenant_id' => null,
        ]);
    }

    public function grantsPlatformSuper(): static
    {
        return $this->state(fn (): array => [
            'scope' => PermissionProfileScope::Platform,
            'owner_tenant_id' => null,
            'grants_platform_super' => true,
            'capabilities' => PermissionCapability::values(),
        ]);
    }
}
