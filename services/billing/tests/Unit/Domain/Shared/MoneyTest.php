<?php

declare(strict_types=1);

namespace Tests\Unit\Domain\Shared;

use App\Domain\Shared\Money;
use InvalidArgumentException;
use PHPUnit\Framework\TestCase;

final class MoneyTest extends TestCase
{
    public function test_stores_integer_minor_units_and_currency(): void
    {
        $money = Money::of(125990, 'brl');

        $this->assertSame(125990, $money->amount);
        $this->assertSame('BRL', $money->currency);
        $this->assertSame('1259.90', $money->toDecimalString());
    }

    public function test_from_decimal_input_parses_string(): void
    {
        $money = Money::fromDecimalInput('1259.90', 'BRL');

        $this->assertSame(125990, $money->amount);
    }

    public function test_from_decimal_input_rejects_float(): void
    {
        $this->expectException(InvalidArgumentException::class);
        $this->expectExceptionMessage('Float money input is forbidden');
        Money::fromDecimalInput(12.59, 'BRL');
    }

    public function test_rejects_negative_amount(): void
    {
        $this->expectException(InvalidArgumentException::class);
        Money::of(-1, 'BRL');
    }

    public function test_add_same_currency(): void
    {
        $sum = Money::of(100, 'BRL')->add(Money::of(50, 'BRL'));

        $this->assertSame(150, $sum->amount);
    }

    public function test_add_rejects_currency_mismatch(): void
    {
        $this->expectException(InvalidArgumentException::class);
        Money::of(100, 'BRL')->add(Money::of(50, 'USD'));
    }
}
