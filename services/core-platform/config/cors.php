<?php

declare(strict_types=1);

/**
 * Comma-separated origins for SPA (npm run dev :3000 + compose web :3002).
 * Prefer CORS_ALLOWED_ORIGINS; else FRONTEND_URL (also accepts CSV).
 */
$raw = env('CORS_ALLOWED_ORIGINS') ?: env('FRONTEND_URL', 'http://localhost:3000,http://localhost:3002');

$allowedOrigins = array_values(array_unique(array_filter(array_map(
    static fn (string $origin): string => rtrim(trim($origin), '/'),
    explode(',', (string) $raw),
))));

return [

    /*
    |--------------------------------------------------------------------------
    | Cross-Origin Resource Sharing (CORS) Configuration
    |--------------------------------------------------------------------------
    |
    | Here you may configure your settings for cross-origin resource sharing
    | or "CORS". This determines what cross-origin operations may execute
    | in web browsers. You are free to adjust these settings as needed.
    |
    | To learn more: https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS
    |
    */

    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['*'],

    'allowed_origins' => $allowedOrigins,

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => ['X-Correlation-Id', 'X-Service'],

    'max_age' => 0,

    'supports_credentials' => false,

];
