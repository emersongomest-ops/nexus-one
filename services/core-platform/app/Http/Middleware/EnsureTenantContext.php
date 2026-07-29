<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Domain\Shared\ErrorCode;
use App\Models\Tenant;
use App\Support\Tenant\TenantContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Resolves tenant from header, validates existence/status, sets TenantContext.
 */
final class EnsureTenantContext
{
    public function handle(Request $request, Closure $next): Response
    {
        $header = (string) config('nexus.tenant_header', 'X-Tenant-Id');
        $tenantId = $request->headers->get($header);

        if ($tenantId === null || trim($tenantId) === '') {
            return response()->json([
                'message' => 'Tenant header is required.',
                'error' => ErrorCode::TenantRequired->value,
            ], 400);
        }

        $tenantId = trim($tenantId);
        $tenant = Tenant::query()->find($tenantId);

        if ($tenant === null) {
            return response()->json([
                'message' => 'Tenant not found.',
                'error' => ErrorCode::TenantNotFound->value,
            ], 404);
        }

        if ($tenant->status !== 'active') {
            return response()->json([
                'message' => 'Tenant is inactive.',
                'error' => ErrorCode::TenantInactive->value,
            ], 403);
        }

        TenantContext::set($tenant->id);

        try {
            return $next($request);
        } finally {
            TenantContext::clear();
        }
    }
}
