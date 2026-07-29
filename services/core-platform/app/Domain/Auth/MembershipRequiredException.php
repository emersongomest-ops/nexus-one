<?php

declare(strict_types=1);

namespace App\Domain\Auth;

use RuntimeException;

final class MembershipRequiredException extends RuntimeException
{
}
