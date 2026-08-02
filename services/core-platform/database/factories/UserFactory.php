<?php

namespace Database\Factories;

use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    /**
     * The current password being used by the factory.
     */
    protected static ?string $password;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'email_verified_at' => now(),
            'password' => static::$password ??= Hash::make('password'),
            'remember_token' => Str::random(10),
            'is_platform_super' => false,
            'platform_diagnostics' => false,
        ];
    }

    /**
     * Indicate that the model's email address should be unverified.
     */
    public function unverified(): static
    {
        return $this->state(fn (array $attributes) => [
            'email_verified_at' => null,
        ]);
    }

    /**
     * Deterministic demo operator (local seed / E2E).
     */
    public function demoOperator(): static
    {
        return $this->state(fn (): array => [
            'name' => 'Demo Operator',
            'email' => 'demo@nexus.local',
            'password' => env('NEXUS_DEMO_PASSWORD', 'demo123456'),
            'email_verified_at' => now(),
            'is_platform_super' => true,
            'platform_diagnostics' => true,
        ]);
    }

    public function platformSuper(): static
    {
        return $this->state(fn (): array => [
            'is_platform_super' => true,
            'platform_diagnostics' => true,
        ]);
    }
}
