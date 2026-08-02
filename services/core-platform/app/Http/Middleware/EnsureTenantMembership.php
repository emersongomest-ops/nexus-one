<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Domain\Shared\ErrorCode;
use App\Support\Authz\PlatformAbac;
use App\Support\Tenant\TenantContext;
use App\Support\Tenant\TenantMembershipService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Requires authenticated user with active membership in current TenantContext
 * OR platform.super (RN-CORE-005 / RN-AUTH-002 / ADR-NX-011).
 */
final class EnsureTenantMembership
{
    public function __construct(
        private readonly TenantMembershipService $memberships,
        private readonly PlatformAbac $abac,
    ) {}

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if ($user === null) {
            return response()->json([
                'message' => 'Authentication required.',
                'error' => ErrorCode::Unauthenticated->value,
            ], 401);
        }

        $tenantId = TenantContext::check();
        if ($tenantId === null) {
            return response()->json([
                'message' => 'Tenant header is required.',
                'error' => ErrorCode::TenantRequired->value,
            ], 400);
        }

        if (
            ! $this->abac->isPlatformSuper($user)
            && ! $this->memberships->userHasActiveMembership((int) $user->id, $tenantId)
        ) {
            return response()->json([
                'message' => 'Active tenant membership required.',
                'error' => ErrorCode::MembershipRequired->value,
            ], 403);
        }

        return $next($request);
    }
}
