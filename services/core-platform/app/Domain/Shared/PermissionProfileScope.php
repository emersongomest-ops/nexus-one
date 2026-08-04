<?php

declare(strict_types=1);

namespace App\Domain\Shared;

enum PermissionProfileScope: string
{
    /** Created by a tenant owner/admin — usable only in their own tenant. */
    case Tenant = 'tenant';
    /** Created by platform.super — usable in whichever tenants they explicitly chose. */
    case Platform = 'platform';
}
