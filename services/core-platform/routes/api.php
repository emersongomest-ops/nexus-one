<?php

declare(strict_types=1);

use App\Http\Controllers\Api\V1\AnalyticsOverviewController;
use App\Http\Controllers\Api\V1\AuthTokenController;
use App\Http\Controllers\Api\V1\BillingController;
use App\Http\Controllers\Api\V1\PasswordResetController;
use App\Http\Controllers\Api\V1\TenantMembershipController;
use App\Http\Controllers\Api\V1\TicketController;
use App\Http\Middleware\EnsureTenantContext;
use App\Http\Middleware\EnsureTenantMembership;
use App\Support\Tenant\TenantContext;
use Illuminate\Support\Facades\Route;

Route::post('/v1/auth/token', [AuthTokenController::class, 'store'])
    ->middleware('throttle:auth-token');

Route::post('/v1/auth/logout', [AuthTokenController::class, 'destroy'])
    ->middleware(['auth:sanctum', 'throttle:60,1']);

Route::post('/v1/auth/forgot-password', [PasswordResetController::class, 'forgot'])
    ->middleware('throttle:auth-password');

Route::post('/v1/auth/reset-password', [PasswordResetController::class, 'reset'])
    ->middleware('throttle:auth-password');

Route::middleware(EnsureTenantContext::class)->group(function (): void {
    Route::get('/v1/context', function () {
        return response()->json([
            'tenant_id' => TenantContext::id(),
            'service' => config('nexus.service'),
        ]);
    });

    Route::middleware(['auth:sanctum', EnsureTenantMembership::class])->group(function (): void {
        Route::get('/v1/me', function () {
            $user = request()->user();

            return response()->json([
                'tenant_id' => TenantContext::id(),
                'user_id' => $user->id,
                'email' => $user->email,
                'name' => $user->name,
                'service' => config('nexus.service'),
            ]);
        });

        Route::get('/v1/analytics/overview', AnalyticsOverviewController::class);

        Route::get('/v1/billing/plans', [BillingController::class, 'plans']);
        Route::get('/v1/billing/subscription', [BillingController::class, 'showSubscription']);
        Route::post('/v1/billing/subscription', [BillingController::class, 'storeSubscription'])
            ->middleware('throttle:30,1');
        Route::post('/v1/billing/usage', [BillingController::class, 'storeUsage'])
            ->middleware('throttle:60,1');

        Route::get('/v1/tickets', [TicketController::class, 'index']);
        Route::post('/v1/tickets', [TicketController::class, 'store'])
            ->middleware('throttle:60,1');
        Route::post('/v1/tickets/{ticket}/sla-breach', [TicketController::class, 'slaBreach'])
            ->middleware('throttle:30,1');

        Route::get('/v1/memberships', [TenantMembershipController::class, 'index']);
        Route::post('/v1/memberships', [TenantMembershipController::class, 'store'])
            ->middleware('throttle:30,1');
        Route::patch('/v1/memberships/{membership}', [TenantMembershipController::class, 'update']);
        Route::delete('/v1/memberships/{membership}', [TenantMembershipController::class, 'destroy']);
    });
});
