<?php

declare(strict_types=1);

namespace App\Domain\Shared;

/**
 * Coarse role labels on tenant membership (ABAC attributes live elsewhere — ADR-NX-002).
 */
enum MembershipRole: string
{
    case Owner = 'owner';
    case Admin = 'admin';
    case Member = 'member';
    case Agent = 'agent';
}
