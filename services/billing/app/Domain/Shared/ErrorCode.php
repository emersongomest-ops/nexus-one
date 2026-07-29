<?php

declare(strict_types=1);

namespace App\Domain\Shared;

enum ErrorCode: string
{
    case Unauthenticated = 'UNAUTHENTICATED';
    case Forbidden = 'FORBIDDEN';
    case ValidationFailed = 'VALIDATION_FAILED';
    case SubscriptionNotFound = 'SUBSCRIPTION_NOT_FOUND';
    case TenantRequired = 'TENANT_REQUIRED';
}
