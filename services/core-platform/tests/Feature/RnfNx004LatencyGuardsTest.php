<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Events\AuthTokenIssued;
use App\Listeners\LogAuthTokenActivity;
use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\LazyLoadingViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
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

    public function test_token_issue_dispatches_auth_token_issued_event(): void
    {
        Event::fake([AuthTokenIssued::class]);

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

        Event::assertDispatched(AuthTokenIssued::class, function (AuthTokenIssued $event) use ($user): bool {
            return $event->userId === (int) $user->id
                && $event->deviceName === 'phpunit';
        });
    }

    public function test_log_auth_token_activity_uses_sync_in_testing(): void
    {
        $listener = $this->app->make(LogAuthTokenActivity::class);

        $this->assertSame('sync', $listener->connection);
    }

    public function test_log_auth_token_activity_uses_deferred_outside_testing(): void
    {
        $this->app->instance('env', 'local');

        $listener = $this->app->make(LogAuthTokenActivity::class);

        $this->assertSame('deferred', $listener->connection);
    }
}
