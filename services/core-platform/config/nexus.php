<?php

declare(strict_types=1);

return [
    'tenant_header' => env('NEXUS_TENANT_HEADER', 'X-Tenant-Id'),
    'service' => env('NEXUS_SERVICE', 'core-platform'),
    'frontend_url' => env('FRONTEND_URL', 'http://localhost:3000'),
    'internal_token' => env('NEXUS_INTERNAL_TOKEN', ''),
    /** Fallback when Billing unreachable / no subscription (ADR-NX-012/040). */
    'max_seats' => (int) env('NEXUS_MAX_SEATS', 10),
    /** ADR-NX-012/040 — Billing base URL for plan max_seats pull. */
    'billing_url' => env('BILLING_URL', ''),

    /** ADR-NX-029 — DSAR erase fan-out bases (empty = skip). All 7 satellites are targeted
     * (security review P0 finding: this used to only reach 2 of 7, so erasure silently never
     * happened everywhere else while still reporting success). */
    'erasure' => [
        'notification_url' => env('NEXUS_ERASURE_NOTIFICATION_URL', ''),
        'ai_gateway_url' => env('NEXUS_ERASURE_AI_GATEWAY_URL', ''),
        'ticket_intelligence_url' => env('NEXUS_ERASURE_TICKET_INTELLIGENCE_URL', ''),
        'billing_url' => env('NEXUS_ERASURE_BILLING_URL', ''),
        'customer_experience_url' => env('NEXUS_ERASURE_CUSTOMER_EXPERIENCE_URL', ''),
        'knowledge_intelligence_url' => env('NEXUS_ERASURE_KNOWLEDGE_INTELLIGENCE_URL', ''),
        'analytics_url' => env('NEXUS_ERASURE_ANALYTICS_URL', ''),
        'workflow_engine_url' => env('NEXUS_ERASURE_WORKFLOW_ENGINE_URL', ''),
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
