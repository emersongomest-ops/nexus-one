<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

final class VerifyInternalServiceToken
{
    public function handle(Request $request, Closure $next): Response
    {
        $expected = (string) config('nexus.internal_token', '');
        if ($expected === '') {
            return response()->json([
                'message' => 'Internal service token not configured.',
                'error' => 'INTERNAL_TOKEN_MISSING',
            ], 503);
        }

        $provided = (string) $request->header('X-Nexus-Internal-Token', '');
        if ($provided === '' || ! hash_equals($expected, $provided)) {
            return response()->json([
                'message' => 'Invalid internal service token.',
                'error' => 'UNAUTHORIZED',
            ], 401);
        }

        return $next($request);
    }
}
