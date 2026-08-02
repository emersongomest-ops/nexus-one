<?php

declare(strict_types=1);

namespace App\Domain\Shared;

/**
 * Allowlisted chat broadcast tags (ADR-NX-036 / D-CHAT-02).
 */
final class ChatTag
{
    /** @var list<string> */
    public const ALLOWED = [
        'support',
        'billing',
        'ops',
        'vip',
        'engineering',
    ];

    /**
     * @param  list<mixed>|null  $tags
     * @return list<string>
     */
    public static function sanitize(?array $tags): array
    {
        if ($tags === null) {
            return [];
        }

        $out = [];
        foreach ($tags as $raw) {
            if (! is_string($raw) && ! is_int($raw)) {
                continue;
            }
            $value = strtolower(trim((string) $raw));
            if ($value === '' || ! in_array($value, self::ALLOWED, true)) {
                continue;
            }
            if (! in_array($value, $out, true)) {
                $out[] = $value;
            }
        }

        return $out;
    }

    public static function isAllowed(string $tag): bool
    {
        return in_array(strtolower(trim($tag)), self::ALLOWED, true);
    }
}
