<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Support\Tenant\TenantContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Resolves tenant from NEXUS_TENANT_HEADER (default X-Tenant-Id).
 * Full ABAC membership checks come later (ADR-NX-002).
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
                'error' => 'TENANT_REQUIRED',
            ], 400);
        }

        TenantContext::set(trim($tenantId));

        try {
            return $next($request);
        } finally {
            TenantContext::clear();
        }
    }
}
