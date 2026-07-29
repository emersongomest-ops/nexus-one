<?php

namespace App\Providers;

use App\Events\AuthTokenIssued;
use App\Events\AuthTokenRevoked;
use App\Events\MembershipInvited;
use App\Events\MembershipRevoked;
use App\Events\TicketSlaBreached;
use App\Listeners\LogAuthTokenActivity;
use App\Listeners\LogMembershipActivity;
use App\Listeners\LogTicketSlaBreached;
use App\Models\Tenant;
use App\Models\User;
use App\Observers\UserObserver;
use App\Policies\TenantPolicy;
use App\Support\Analytics\AnalyticsOverviewProvider;
use App\Support\Analytics\DemoAnalyticsCatalog;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->singleton(AnalyticsOverviewProvider::class, DemoAnalyticsCatalog::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // RNF-NX-004 G3 — https://laravel.com/docs/13.x/eloquent-relationships#preventing-lazy-loading
        Model::preventLazyLoading(! $this->app->isProduction());

        Gate::policy(Tenant::class, TenantPolicy::class);
        User::observe(UserObserver::class);

        Event::listen(AuthTokenIssued::class, LogAuthTokenActivity::class);
        Event::listen(AuthTokenRevoked::class, LogAuthTokenActivity::class);
        Event::listen(MembershipInvited::class, LogMembershipActivity::class);
        Event::listen(MembershipRevoked::class, LogMembershipActivity::class);
        Event::listen(TicketSlaBreached::class, LogTicketSlaBreached::class);

        RateLimiter::for('auth-token', function (Request $request) {
            return Limit::perMinute((int) config('nexus.throttle.auth_token_per_minute', 5))
                ->by($request->ip());
        });

        RateLimiter::for('auth-password', function (Request $request) {
            return Limit::perMinute((int) config('nexus.throttle.auth_password_per_minute', 5))
                ->by($request->ip());
        });

        ResetPassword::createUrlUsing(function (User $user, string $token): string {
            $base = rtrim((string) config('nexus.frontend_url'), '/');

            return $base.'/reset-password?'.http_build_query([
                'token' => $token,
                'email' => $user->getEmailForPasswordReset(),
            ]);
        });
    }
}
