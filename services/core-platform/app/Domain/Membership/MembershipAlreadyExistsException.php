<?php

declare(strict_types=1);

namespace App\Domain\Membership;

use RuntimeException;

final class MembershipAlreadyExistsException extends RuntimeException {}
