<?php

declare(strict_types=1);

use App\Http\Middleware\EnsureTenantContext;
use App\Support\Tenant\TenantContext;
use Illuminate\Support\Facades\Route;

Route::middleware(EnsureTenantContext::class)->group(function (): void {
    Route::get('/v1/context', function () {
        return response()->json([
            'tenant_id' => TenantContext::id(),
            'service' => config('nexus.service'),
        ]);
    });
});
