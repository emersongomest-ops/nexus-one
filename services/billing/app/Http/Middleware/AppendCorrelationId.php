<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

/** RNF-NX-005 O1 — propagate/generate correlation_id on every request (incl. /up). */
final class AppendCorrelationId
{
    public function handle(Request $request, Closure $next): Response
    {
        $incoming = $request->headers->get('X-Correlation-Id')
            ?: $request->headers->get('X-Request-Id');
        $correlationId = is_string($incoming) && trim($incoming) !== ''
            ? trim($incoming)
            : (string) Str::uuid();

        $request->headers->set('X-Correlation-Id', $correlationId);

        /** @var Response $response */
        $response = $next($request);
        $response->headers->set('X-Correlation-Id', $correlationId);
        $response->headers->set('X-Service', (string) config('nexus.service', 'billing'));

        return $response;
    }
}
