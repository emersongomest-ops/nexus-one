<?php

namespace Database\Seeders;

use App\Domain\Shared\MembershipRole;
use App\Domain\Shared\MembershipStatus;
use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $primary = Tenant::query()->updateOrCreate(
            ['slug' => 'nexus-demo'],
            [
                'name' => 'Nexus Demo',
                'status' => 'active',
            ],
        );

        $secondary = Tenant::query()->updateOrCreate(
            ['slug' => 'nexus-partner'],
            [
                'name' => 'Nexus Partner',
                'status' => 'active',
            ],
        );

        $user = User::query()->updateOrCreate(
            ['email' => 'demo@nexus.local'],
            [
                'name' => 'Demo Operator',
                'password' => env('NEXUS_DEMO_PASSWORD', 'demo123456'),
            ],
        );

        TenantMembership::query()->updateOrCreate(
            [
                'tenant_id' => $primary->id,
                'user_id' => $user->id,
            ],
            [
                'role' => MembershipRole::Owner,
                'status' => MembershipStatus::Active,
            ],
        );

        TenantMembership::query()->updateOrCreate(
            [
                'tenant_id' => $secondary->id,
                'user_id' => $user->id,
            ],
            [
                'role' => MembershipRole::Admin,
                'status' => MembershipStatus::Active,
            ],
        );
    }
}
