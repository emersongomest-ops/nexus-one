<?php

declare(strict_types=1);

use App\Http\Controllers\Api\V1\BillingController;
use App\Http\Middleware\AuthenticateViaCore;
use Illuminate\Support\Facades\Route;

Route::middleware(AuthenticateViaCore::class)->prefix('v1/billing')->group(function (): void {
    Route::get('/plans', [BillingController::class, 'plans']);
    Route::get('/subscription', [BillingController::class, 'showSubscription']);
    Route::post('/subscription', [BillingController::class, 'storeSubscription'])
        ->middleware('throttle:30,1');
    Route::post('/usage', [BillingController::class, 'storeUsage'])
        ->middleware('throttle:60,1');
});
