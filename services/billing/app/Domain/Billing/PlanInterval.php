<?php

declare(strict_types=1);

namespace App\Domain\Billing;

enum PlanInterval: string
{
    case Monthly = 'monthly';
    case Yearly = 'yearly';
}
