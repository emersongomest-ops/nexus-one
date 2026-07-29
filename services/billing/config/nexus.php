<?php

declare(strict_types=1);

return [
    'service' => env('NEXUS_SERVICE', 'billing'),
    /** introspect (default/prod) | dev (tests only) */
    'auth_mode' => env('NEXUS_AUTH_MODE', 'introspect'),
    'core_introspect_url' => env('CORE_INTROSPECT_URL', 'http://laravel.test/api/v1/me'),
];
