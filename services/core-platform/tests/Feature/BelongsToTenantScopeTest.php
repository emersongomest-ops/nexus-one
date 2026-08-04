<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\FeatureFlag;
use App\Models\Tenant;
use App\Support\Tenant\TenantContext;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class BelongsToTenantScopeTest extends TestCase
{
    use RefreshDatabase;

    public function test_global_scope_isolates_feature_flags_by_tenant(): void
    {
        $tenantA = Tenant::factory()->create();
        $tenantB = Tenant::factory()->create();

        TenantContext::set($tenantA->id);
        FeatureFlag::factory()->create(['tenant_id' => $tenantA->id, 'key' => 'a_only']);
        TenantContext::clear();

        TenantContext::set($tenantB->id);
        FeatureFlag::factory()->create(['tenant_id' => $tenantB->id, 'key' => 'b_only']);
        TenantContext::clear();

        TenantContext::set($tenantA->id);
        $keys = FeatureFlag::query()->pluck('key')->all();
        TenantContext::clear();

        $this->assertSame(['a_only'], $keys);
    }

    public function test_creating_without_context_fails(): void
    {
        $this->expectException(\RuntimeException::class);

        FeatureFlag::query()->create([
            'key' => 'no_tenant',
            'enabled' => true,
        ]);
    }

    /**
     * Fail-closed (was fail-open): a read with no tenant context must throw, not silently
     * return every tenant's rows. Guards against a future Job/Command touching this model
     * outside an HTTP request and forgetting to set TenantContext.
     */
    public function test_reading_without_context_throws_instead_of_returning_everything(): void
    {
        $tenantA = Tenant::factory()->create();
        TenantContext::set($tenantA->id);
        FeatureFlag::factory()->create(['tenant_id' => $tenantA->id, 'key' => 'a_only']);
        TenantContext::clear();

        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('Tenant context is not set');

        FeatureFlag::query()->get();
    }

    public function test_reading_without_context_still_works_via_explicit_opt_out(): void
    {
        $tenantA = Tenant::factory()->create();
        TenantContext::set($tenantA->id);
        FeatureFlag::factory()->create(['tenant_id' => $tenantA->id, 'key' => 'a_only']);
        TenantContext::clear();

        $keys = FeatureFlag::query()
            ->withoutGlobalScope(\App\Models\Concerns\BelongsToTenantScope::class)
            ->pluck('key')
            ->all();

        $this->assertSame(['a_only'], $keys);
    }
}
