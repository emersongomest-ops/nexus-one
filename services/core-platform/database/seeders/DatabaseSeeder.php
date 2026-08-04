<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Domain\Shared\MembershipRole;
use App\Domain\Shared\MembershipStatus;
use App\Models\Concerns\BelongsToTenantScope;
use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

/**
 * Demo seed via Eloquent factories (Laravel 13 seeding docs).
 * Idempotent on slug/email — O(1) lookups per entity.
 * Billing plans live in services/billing (ADR-NX-008).
 */
class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        $primary = $this->upsertTenant(Tenant::factory()->demo()->make()->getAttributes());
        $secondary = $this->upsertTenant(Tenant::factory()->partner()->make()->getAttributes());

        $demoAttrs = User::factory()->demoOperator()->make()->getAttributes();
        $user = User::query()->updateOrCreate(
            ['email' => $demoAttrs['email']],
            $demoAttrs,
        );
        $user->forceFill([
            'is_platform_super' => true,
            'platform_diagnostics' => true,
        ])->save();

        // HQ master on Demo; common agent on Partner (persona switch via tenant).
        $this->upsertMembership($primary->id, (int) $user->id, MembershipRole::Owner);
        $this->upsertMembership($secondary->id, (int) $user->id, MembershipRole::Member);

        $memberAttrs = User::factory()->state([
            'name' => 'Partner Member',
            'email' => 'member@nexus.local',
            'password' => env('NEXUS_DEMO_PASSWORD', 'demo123456'),
            'email_verified_at' => now(),
        ])->make()->getAttributes();
        $member = User::query()->updateOrCreate(
            ['email' => $memberAttrs['email']],
            $memberAttrs,
        );
        $this->upsertMembership($secondary->id, (int) $member->id, MembershipRole::Member);
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    private function upsertTenant(array $attributes): Tenant
    {
        /** @var Tenant $tenant */
        $tenant = Tenant::query()->updateOrCreate(
            ['slug' => $attributes['slug']],
            $attributes,
        );

        return $tenant;
    }

    private function upsertMembership(string $tenantId, int $userId, MembershipRole $role): void
    {
        // Seeders run outside any HTTP request, so there is no TenantContext to satisfy the
        // fail-closed BelongsToTenantScope — opt out explicitly, same as
        // TenantMembershipService's cross-tenant reads. tenant_id is already the WHERE match
        // above, so this does not weaken isolation, it just runs it without a request-scoped
        // context that will never exist here.
        TenantMembership::query()->withoutGlobalScope(BelongsToTenantScope::class)->updateOrCreate(
            [
                'tenant_id' => $tenantId,
                'user_id' => $userId,
            ],
            TenantMembership::factory()
                ->state([
                    'tenant_id' => $tenantId,
                    'user_id' => $userId,
                    'role' => $role,
                    'status' => MembershipStatus::Active,
                ])
                ->make()
                ->getAttributes(),
        );
    }
}
