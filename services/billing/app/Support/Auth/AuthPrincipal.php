<?php

declare(strict_types=1);

namespace App\Support\Auth;

use Illuminate\Http\Request;

/** Principal resolved from Core token (SSO) or local test headers. */
final readonly class AuthPrincipal
{
    /**
     * @param  list<string>|null  $capabilities  B3 R5-01 — null = no permission_profile
     *     assigned on the active membership (legacy role-only gating, unrestricted by
     *     capability); a list = the exact allowlist to enforce on top of the role ceiling.
     *     Mirrors satellite-kit's hasCapability() on the Node side.
     */
    public function __construct(
        public int $userId,
        public string $tenantId,
        public string $role,
        public ?array $capabilities = null,
    ) {}

    /** True when $capabilities is null (no profile assigned) or contains $capability. */
    public function hasCapability(string $capability): bool
    {
        return $this->capabilities === null || in_array($capability, $this->capabilities, true);
    }

    public function canManageBilling(): bool
    {
        return in_array($this->role, ['owner', 'admin'], true)
            && $this->hasCapability('billing.manage');
    }

    public static function fromRequest(Request $request): ?self
    {
        /** @var self|null $principal */
        $principal = $request->attributes->get('nexus.principal');

        return $principal;
    }
}
