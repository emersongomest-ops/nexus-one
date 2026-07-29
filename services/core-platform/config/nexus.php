<?php

declare(strict_types=1);

return [
    'tenant_header' => env('NEXUS_TENANT_HEADER', 'X-Tenant-Id'),
    'service' => env('NEXUS_SERVICE', 'core-platform'),
    'frontend_url' => env('FRONTEND_URL', 'http://localhost:3000'),
];
