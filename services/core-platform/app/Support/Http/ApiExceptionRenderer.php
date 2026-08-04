<?php

declare(strict_types=1);

namespace App\Support\Http;

use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

/**
 * Sanitizes unhandled API exceptions so clients never receive raw SQL,
 * connection strings, or other infrastructure details (LIVE4-04).
 */
final class ApiExceptionRenderer
{
    public static function isApiRequest(Request $request): bool
    {
        return $request->is('api/*') || $request->expectsJson();
    }

    public static function exposesClientMessage(Throwable $exception): bool
    {
        return $exception instanceof ValidationException
            || $exception instanceof HttpExceptionInterface
            || $exception instanceof AuthenticationException
            || $exception instanceof AuthorizationException
            || self::isDomainException($exception);
    }

    public static function render(Throwable $exception, Request $request): ?JsonResponse
    {
        if (! self::isApiRequest($request) || self::exposesClientMessage($exception)) {
            return null;
        }

        Log::error('api.unhandled_exception', [
            'exception' => $exception::class,
            'message' => $exception->getMessage(),
            'correlation_id' => $request->headers->get('X-Correlation-Id'),
            'path' => $request->path(),
        ]);

        $status = $exception instanceof QueryException
            ? Response::HTTP_SERVICE_UNAVAILABLE
            : Response::HTTP_INTERNAL_SERVER_ERROR;

        return response()->json([
            'message' => self::clientMessage($exception),
            'error' => self::errorCode($exception),
        ], $status);
    }

    private static function isDomainException(Throwable $exception): bool
    {
        return str_starts_with($exception::class, 'App\\Domain\\');
    }

    private static function clientMessage(Throwable $exception): string
    {
        if ($exception instanceof QueryException) {
            return 'A database error occurred. Please try again later.';
        }

        return 'An unexpected error occurred.';
    }

    private static function errorCode(Throwable $exception): string
    {
        if ($exception instanceof QueryException) {
            return 'DATABASE_ERROR';
        }

        return 'INTERNAL_ERROR';
    }
}
