<?php

declare(strict_types=1);

use App\Http\Controllers\Api\V1\AnalyticsOverviewController;
use App\Http\Controllers\Api\V1\AuthTokenController;
use App\Http\Controllers\Api\V1\PasswordResetController;
use App\Http\Middleware\EnsureTenantContext;
use App\Http\Middleware\EnsureTenantMembership;
use App\Support\Tenant\TenantContext;
use Illuminate\Support\Facades\Route;

Route::post('/v1/auth/token', [AuthTokenController::class, 'store'])
    ->middleware(app()->isProduction() ? 'throttle:5,1' : 'throttle:60,1');

Route::post('/v1/auth/logout', [AuthTokenController::class, 'destroy'])
    ->middleware(['auth:sanctum', 'throttle:60,1']);

Route::post('/v1/auth/forgot-password', [PasswordResetController::class, 'forgot'])
    ->middleware(app()->isProduction() ? 'throttle:5,1' : 'throttle:30,1');

Route::post('/v1/auth/reset-password', [PasswordResetController::class, 'reset'])
    ->middleware(app()->isProduction() ? 'throttle:5,1' : 'throttle:30,1');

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
    });
});
