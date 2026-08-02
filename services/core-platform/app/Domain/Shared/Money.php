<?php

declare(strict_types=1);

namespace App\Domain\Shared;

use InvalidArgumentException;

/**
 * Money as integer minor units + ISO currency (ADR-NX-001 / RN-BILL-001).
 * Domain never uses float/decimal binary for amounts.
 */
final readonly class Money
{
    public string $currency;

    public function __construct(
        public int $amount,
        string $currency,
    ) {
        if ($amount < 0) {
            throw new InvalidArgumentException('Money amount must be non-negative.');
        }

        $normalized = strtoupper(trim($currency));
        if (! preg_match('/^[A-Z]{3}$/', $normalized)) {
            throw new InvalidArgumentException('Currency must be a 3-letter ISO code.');
        }

        $this->currency = $normalized;
    }

    /** @throws InvalidArgumentException */
    public static function of(int $amount, string $currency = 'BRL'): self
    {
        return new self($amount, $currency);
    }

    /**
     * Parse decimal string or whole major units (int) into minor units (e.g. "1259.90" → 125990).
     * Float forbidden (ADR-NX-001 / ADR-NX-020) — pass a decimal string instead.
     *
     * @throws InvalidArgumentException
     */
    public static function fromDecimalInput(string|int|float $value, string $currency = 'BRL'): self
    {
        if (is_float($value)) {
            throw new InvalidArgumentException(
                'Float money input is forbidden (ADR-NX-001). Use a decimal string.',
            );
        }

        if (is_int($value)) {
            if ($value < 0) {
                throw new InvalidArgumentException('Money amount must be non-negative.');
            }

            return new self($value * 100, $currency);
        }

        $normalized = trim($value);

        if ($normalized === '' || ! preg_match('/^\d+(\.\d{1,2})?$/', $normalized)) {
            throw new InvalidArgumentException('Invalid money decimal format.');
        }

        if (str_contains($normalized, '.')) {
            [$whole, $fraction] = explode('.', $normalized, 2);
            $fraction = str_pad($fraction, 2, '0');
        } else {
            $whole = $normalized;
            $fraction = '00';
        }

        return new self(((int) $whole) * 100 + (int) $fraction, $currency);
    }

    public function toDecimalString(): string
    {
        return sprintf('%d.%02d', intdiv($this->amount, 100), $this->amount % 100);
    }

    public function add(self $other): self
    {
        $this->assertSameCurrency($other);

        return new self($this->amount + $other->amount, $this->currency);
    }

    public function sub(self $other): self
    {
        $this->assertSameCurrency($other);

        $result = $this->amount - $other->amount;
        if ($result < 0) {
            throw new InvalidArgumentException('Money subtraction would be negative.');
        }

        return new self($result, $this->currency);
    }

    public function equals(self $other): bool
    {
        return $this->amount === $other->amount && $this->currency === $other->currency;
    }

    private function assertSameCurrency(self $other): void
    {
        if ($this->currency !== $other->currency) {
            throw new InvalidArgumentException('Currency mismatch.');
        }
    }
}
