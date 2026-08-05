<?php

declare(strict_types=1);

use App\Http\Controllers\HealthController;
use Illuminate\Support\Facades\Route;

Route::get('/', [HealthController::class, 'welcome']);

/** Health JSON leve (RNF-NX-004 / load) — /up Laravel continua HTML. */
Route::get('/health', [HealthController::class, 'health']);
