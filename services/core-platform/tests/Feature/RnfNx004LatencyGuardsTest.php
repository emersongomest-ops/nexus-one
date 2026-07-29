<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Jobs\RecordAuthAuditJob;
use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\LazyLoadingViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

final class RnfNx004LatencyGuardsTest extends TestCase
{
    use RefreshDatabase;

    public function test_lazy_loading_is_prevented_on_hydrated_collections(): void
    {
        Model::preventLazyLoading(true);

        $user = User::factory()->create();
        $tenantA = Tenant::factory()->create();
        $tenantB = Tenant::factory()->create();
        TenantMembership::factory()->owner()->create([
            'user_id' => $user->id,
            'tenant_id' => $tenantA->id,
        ]);
        TenantMembership::factory()->admin()->create([
            'user_id' => $user->id,
            'tenant_id' => $tenantB->id,
        ]);

        // Laravel copies preventsLazyLoading onto models only when hydrate count > 1
        // (N+1 guard — see Eloquent Builder::hydrate).
        $memberships = TenantMembership::query()
            ->withoutGlobalScopes()
            ->where('user_id', $user->id)
            ->get();

        $this->assertCount(2, $memberships);
        $membership = $memberships->first();
        $this->assertTrue($membership->preventsLazyLoading);
        $this->assertFalse($membership->relationLoaded('tenant'));

        $this->expectException(LazyLoadingViolationException::class);
        $membership->tenant;
    }

    public function test_token_issue_persists_auth_audit_event(): void
    {
        $user = User::factory()->create([
            'email' => 'audit@example.com',
            'password' => 'secret-pass-123',
        ]);
        $tenant = Tenant::factory()->create();
        TenantMembership::factory()->owner()->create([
            'user_id' => $user->id,
            'tenant_id' => $tenant->id,
        ]);

        $this->postJson('/api/v1/auth/token', [
            'email' => 'audit@example.com',
            'password' => 'secret-pass-123',
            'device_name' => 'phpunit',
        ])->assertOk();

        $this->assertDatabaseHas('auth_audit_events', [
            'action' => 'token.issued',
            'user_id' => $user->id,
        ]);
    }

    public function test_connection_for_environment_sync_in_testing(): void
    {
        $this->assertSame('sync', RecordAuthAuditJob::connectionForEnvironment());
    }

    public function test_connection_for_environment_deferred_outside_testing(): void
    {
        $this->app->instance('env', 'local');

        $this->assertSame('deferred', RecordAuthAuditJob::connectionForEnvironment());
    }

    public function test_dispatch_deferred_pushes_with_deferred_connection(): void
    {
        Queue::fake();
        $this->app->instance('env', 'local');

        RecordAuthAuditJob::dispatchDeferred('token.issued', 1, '127.0.0.1');

        Queue::assertPushed(RecordAuthAuditJob::class, function (RecordAuthAuditJob $job): bool {
            return $job->connection === 'deferred';
        });
    }
}
