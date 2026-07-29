<?php

declare(strict_types=1);

namespace App\Domain\Auth;

/**
 * @phpstan-type TenantRow array{id: string, name: string, slug: string, role: string}
 */
final readonly class IssuedAuthToken
{
    /**
     * @param  list<TenantRow>  $tenants
     */
    public function __construct(
        public string $plainTextToken,
        public string $defaultTenantId,
        public array $tenants,
        public int $userId,
    ) {}
}
