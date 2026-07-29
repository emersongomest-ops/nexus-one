<?php

declare(strict_types=1);

namespace App\Domain\Shared;

enum MembershipStatus: string
{
    case Active = 'active';
    case Invited = 'invited';
    case Suspended = 'suspended';
}
