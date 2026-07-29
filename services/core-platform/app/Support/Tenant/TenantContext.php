<?php

declare(strict_types=1);

namespace App\Support\Tenant;

use RuntimeException;

/**
 * Request-scoped tenant context (multi-tenant isolation).
 */
final class TenantContext
{
    private static ?string $tenantId = null;

    public static function set(string $tenantId): void
    {
        $tenantId = trim($tenantId);
        if ($tenantId === '') {
            throw new RuntimeException('Tenant id cannot be empty.');
        }

        self::$tenantId = $tenantId;
    }

    public static function id(): string
    {
        if (self::$tenantId === null) {
            throw new RuntimeException('Tenant context is not set.');
        }

        return self::$tenantId;
    }

    public static function check(): ?string
    {
        return self::$tenantId;
    }

    public static function clear(): void
    {
        self::$tenantId = null;
    }
}
