<?php

declare(strict_types=1);

namespace App\Domain\Membership;

use RuntimeException;

/**
 * B3 R5-01 — actor's role ceiling would allow the action, but the actor's active
 * permission_profile does not grant the required PermissionCapability. Distinct from
 * RoleCapExceededException (role itself too low) so clients/tests can tell the two 403s apart.
 */
final class CapabilityDeniedException extends RuntimeException
{
}
