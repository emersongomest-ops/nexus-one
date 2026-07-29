<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Domain\Shared\MembershipRole;
use App\Domain\Shared\MembershipStatus;
use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<TenantMembership>
 */
class TenantMembershipFactory extends Factory
{
    protected $model = TenantMembership::class;

    public function definition(): array
    {
        return [
            'tenant_id' => Tenant::factory(),
            'user_id' => User::factory(),
            'role' => MembershipRole::Member,
            'status' => MembershipStatus::Active,
        ];
    }

    public function suspended(): static
    {
        return $this->state(fn (): array => [
            'status' => MembershipStatus::Suspended,
        ]);
    }

    public function invited(): static
    {
        return $this->state(fn (): array => [
            'status' => MembershipStatus::Invited,
        ]);
    }

    public function owner(): static
    {
        return $this->state(fn (): array => [
            'role' => MembershipRole::Owner,
            'status' => MembershipStatus::Active,
        ]);
    }

    public function admin(): static
    {
        return $this->state(fn (): array => [
            'role' => MembershipRole::Admin,
            'status' => MembershipStatus::Active,
        ]);
    }
}
