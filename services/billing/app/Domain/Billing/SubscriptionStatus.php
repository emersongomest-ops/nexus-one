<?php

declare(strict_types=1);

namespace App\Domain\Billing;

enum SubscriptionStatus: string
{
    case Trialing = 'trialing';
    case Active = 'active';
    case Canceled = 'canceled';
}
