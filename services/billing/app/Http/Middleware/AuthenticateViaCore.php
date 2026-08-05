<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Support\Auth\AuthPrincipal;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

/**
 * SSO: validate Core Sanctum token — never a second login (ADR-NX-008 §5).
 * NEXUS_AUTH_MODE=dev is tests/local only.
 */
final class AuthenticateViaCore
{
    public function handle(Request $request, Closure $next): Response
    {
        $correlationId = $request->header('X-Correlation-Id')
            ?: $request->header('X-Request-Id')
            ?: (string) Str::uuid();
        $request->headers->set('X-Correlation-Id', $correlationId);

        $mode = (string) config('nexus.auth_mode', 'introspect');

        $principal = $mode === 'dev'
            ? $this->resolveDev($request)
            : $this->resolveIntrospect($request, $correlationId);

        if ($principal === null) {
            return response()->json([
                'message' => 'Unauthenticated.',
                'error' => 'UNAUTHENTICATED',
                'correlation_id' => $correlationId,
            ], 401);
        }

        $request->attributes->set('nexus.principal', $principal);
        $request->attributes->set('nexus.correlation_id', $correlationId);

        $response = $next($request);
        $response->headers->set('X-Correlation-Id', $correlationId);
        $response->headers->set('X-Service', (string) config('nexus.service', 'billing'));

        return $response;
    }

    private function resolveDev(Request $request): ?AuthPrincipal
    {
        $auth = $request->header('Authorization', '');
        if (! str_starts_with($auth, 'Bearer ') || trim(substr($auth, 7)) === '') {
            return null;
        }

        $tenantId = trim((string) $request->header('X-Tenant-Id', ''));
        $userId = (int) $request->header('X-User-Id', '0');
        $role = strtolower(trim((string) $request->header('X-Tenant-Role', 'member')));

        if ($tenantId === '' || $userId < 1) {
            return null;
        }

        if (! in_array($role, ['owner', 'admin', 'member'], true)) {
            $role = 'member';
        }

        // Dev-mode capability simulation (tests only — mirrors satellite-kit's resolveDev).
        // Header absent → null (no profile assigned, role-only). Header present (even empty
        // string) → explicit list, possibly empty.
        $capabilitiesHeader = $request->header('X-Tenant-Capabilities');
        $capabilities = $capabilitiesHeader === null
            ? null
            : array_values(array_filter(array_map('trim', explode(',', (string) $capabilitiesHeader))));

        return new AuthPrincipal($userId, $tenantId, $role, $capabilities);
    }

    private function resolveIntrospect(Request $request, string $correlationId): ?AuthPrincipal
    {
        $auth = $request->header('Authorization', '');
        if (! str_starts_with($auth, 'Bearer ')) {
            return null;
        }

        $tenantId = trim((string) $request->header('X-Tenant-Id', ''));
        if ($tenantId === '') {
            return null;
        }

        $url = (string) config('nexus.core_introspect_url');
        if ($url === '') {
            return null;
        }

        $response = Http::withHeaders([
            'Authorization' => $auth,
            'X-Tenant-Id' => $tenantId,
            'X-Correlation-Id' => $correlationId,
            'Accept' => 'application/json',
        ])->timeout(5)->get($url);

        if (! $response->successful()) {
            return null;
        }

        $userId = (int) $response->json('user_id', 0);
        if ($userId < 1) {
            return null;
        }

        $role = strtolower((string) $response->json('role', $response->json('membership_role', 'member')));
        if (! in_array($role, ['owner', 'admin', 'member'], true)) {
            $role = 'member';
        }

        // B3 R5-01 — Core's /me returns `capabilities`: null (no permission_profile assigned,
        // or platform.super) means unrestricted-by-capability; an array is the exact allowlist.
        // This was previously dropped on the floor here, which is why billing.manage never
        // actually enforced anything beyond the role ceiling.
        $rawCapabilities = $response->json('capabilities');
        $capabilities = is_array($rawCapabilities)
            ? array_values(array_map('strval', $rawCapabilities))
            : null;

        return new AuthPrincipal($userId, $tenantId, $role, $capabilities);
    }
}
