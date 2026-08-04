<?php

declare(strict_types=1);

namespace App\Domain\Membership;

use RuntimeException;

/** Only platform.super may create/edit a profile with grants_platform_super=true. */
final class PlatformSuperGrantForbiddenException extends RuntimeException
{
}
