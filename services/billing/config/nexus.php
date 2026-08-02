<?php

declare(strict_types=1);

return [
    'service' => env('NEXUS_SERVICE', 'billing'),
    /** introspect (default/prod) | dev (tests only) */
    'auth_mode' => env('NEXUS_AUTH_MODE', 'introspect'),
    'core_introspect_url' => env('CORE_INTROSPECT_URL', 'http://laravel.test/api/v1/me'),
    /** ADR-NX-040 — Core base URL for seat-quota push after subscribe (empty = skip). */
    'core_url' => env('CORE_URL', env('CORE_BROADCAST_URL', '')),
    /** ADR-NX-029/040 — shared internal token (DSAR + seat-quota push). */
    'internal_token' => env('NEXUS_INTERNAL_TOKEN', ''),
];
