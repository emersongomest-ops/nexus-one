<?php

declare(strict_types=1);

namespace App\Domain\Shared;

/**
 * Stable API / domain error codes (expand per bounded context).
 */
enum ErrorCode: string
{
    case TenantRequired = 'TENANT_REQUIRED';
    case TenantNotFound = 'TENANT_NOT_FOUND';
    case TenantInactive = 'TENANT_INACTIVE';
    case MembershipRequired = 'MEMBERSHIP_REQUIRED';
    case Unauthenticated = 'UNAUTHENTICATED';
    case InvalidCredentials = 'INVALID_CREDENTIALS';
    case InvalidResetToken = 'INVALID_RESET_TOKEN';
    case ResetThrottled = 'RESET_THROTTLED';
    case Forbidden = 'FORBIDDEN';
    case ValidationFailed = 'VALIDATION_FAILED';
    case LastOwnerRequired = 'LAST_OWNER_REQUIRED';
    case MembershipExists = 'MEMBERSHIP_EXISTS';
    case MembershipNotFound = 'MEMBERSHIP_NOT_FOUND';
    case RoleCapExceeded = 'ROLE_CAP_EXCEEDED';
    case SeatLimitExceeded = 'SEAT_LIMIT_EXCEEDED';
    case PermissionProfileNotFound = 'PERMISSION_PROFILE_NOT_FOUND';
    case PlatformSuperGrantForbidden = 'PLATFORM_SUPER_GRANT_FORBIDDEN';
    case TeamNotFound = 'TEAM_NOT_FOUND';
    case ApproverGroupNotFound = 'APPROVER_GROUP_NOT_FOUND';
    case SectorNotFound = 'SECTOR_NOT_FOUND';
    case CapabilityDenied = 'CAPABILITY_DENIED';
}
