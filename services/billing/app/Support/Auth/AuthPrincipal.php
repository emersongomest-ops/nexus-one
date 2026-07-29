<?php

declare(strict_types=1);

namespace App\Support\Auth;

use Illuminate\Http\Request;

/** Principal resolved from Core token (SSO) or local test headers. */
final readonly class AuthPrincipal
{
    public function __construct(
        public int $userId,
        public string $tenantId,
        public string $role,
    ) {}

    public function canManageBilling(): bool
    {
        return in_array($this->role, ['owner', 'admin'], true);
    }

    public static function fromRequest(Request $request): ?self
    {
        /** @var self|null $principal */
        $principal = $request->attributes->get('nexus.principal');

        return $principal;
    }
}
