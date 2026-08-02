<?php

declare(strict_types=1);

return [
    'tenant_header' => env('NEXUS_TENANT_HEADER', 'X-Tenant-Id'),
    'service' => env('NEXUS_SERVICE', 'core-platform'),
    'frontend_url' => env('FRONTEND_URL', 'http://localhost:3000'),
    'internal_token' => env('NEXUS_INTERNAL_TOKEN', ''),
    /** Lab seat ceiling when Billing quota is not wired (ADR-NX-012). */
    'max_seats' => (int) env('NEXUS_MAX_SEATS', 10),

    /** ADR-NX-029 — DSAR erase fan-out bases (empty = skip). */
    'erasure' => [
        'notification_url' => env('NEXUS_ERASURE_NOTIFICATION_URL', ''),
        'ai_gateway_url' => env('NEXUS_ERASURE_AI_GATEWAY_URL', ''),
    ],

    /*
    | Auth throttle (named RateLimiter — Laravel 13 docs).
    | testing/production: tight; local: looser for Playwright/manual QA.
    */
    'throttle' => [
        'auth_token_per_minute' => (int) env(
            'NEXUS_THROTTLE_AUTH_TOKEN',
            match (true) {
                env('APP_ENV') === 'testing', env('APP_ENV') === 'production' => 5,
                default => 60,
            },
        ),
        'auth_password_per_minute' => (int) env(
            'NEXUS_THROTTLE_AUTH_PASSWORD',
            match (true) {
                env('APP_ENV') === 'testing', env('APP_ENV') === 'production' => 5,
                default => 30,
            },
        ),
    ],
];
