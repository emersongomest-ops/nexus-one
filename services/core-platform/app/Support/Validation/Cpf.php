<?php

declare(strict_types=1);

namespace App\Support\Validation;

/** Brazilian CPF checksum validation — real validation, not just "11 digits". */
final class Cpf
{
    public static function isValid(string $cpf): bool
    {
        $digits = preg_replace('/\D/', '', $cpf) ?? '';
        if (strlen($digits) !== 11) {
            return false;
        }
        // All-same-digit sequences ("00000000000".."99999999999") pass the checksum math
        // below by construction but are never real CPFs — explicitly rejected.
        if (preg_match('/^(\d)\1{10}$/', $digits) === 1) {
            return false;
        }

        for ($position = 9; $position <= 10; $position++) {
            $sum = 0;
            for ($i = 0; $i < $position; $i++) {
                $sum += ((int) $digits[$i]) * ($position + 1 - $i);
            }
            $remainder = ($sum * 10) % 11;
            if ($remainder === 10) {
                $remainder = 0;
            }
            if ($remainder !== (int) $digits[$position]) {
                return false;
            }
        }

        return true;
    }

    /** Digits only — the canonical storage/comparison form. */
    public static function normalize(string $cpf): string
    {
        return preg_replace('/\D/', '', $cpf) ?? '';
    }
}
