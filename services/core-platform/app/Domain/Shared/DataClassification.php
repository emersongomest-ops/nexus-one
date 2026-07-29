<?php

declare(strict_types=1);

namespace App\Domain\Shared;

/**
 * Data classification levels (ADR-NX-003 / RN-SEC-001).
 */
enum DataClassification: string
{
    case Public = 'public';
    case Internal = 'internal';
    case Confidential = 'confidential';
    case Restricted = 'restricted';

    public function allowsAiRetrievalByDefault(): bool
    {
        return match ($this) {
            self::Public, self::Internal => true,
            self::Confidential, self::Restricted => false,
        };
    }

    public function requiresEncryptionAtRest(): bool
    {
        return match ($this) {
            self::Confidential, self::Restricted => true,
            self::Public, self::Internal => false,
        };
    }

    public function atLeastAsStrictAs(self $other): bool
    {
        return $this->rank() >= $other->rank();
    }

    private function rank(): int
    {
        return match ($this) {
            self::Public => 0,
            self::Internal => 1,
            self::Confidential => 2,
            self::Restricted => 3,
        };
    }
}
