<?php

declare(strict_types=1);

namespace App\Models;

use App\Domain\Shared\MembershipRole;
use App\Domain\Shared\MembershipStatus;
use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * User ↔ tenant link (DOM-CORE Organization / Identity).
 */
class TenantMembership extends Model
{
    /** @use HasFactory<\Database\Factories\TenantMembershipFactory> */
    use BelongsToTenant;
    use HasFactory;
    use HasUlids;

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'tenant_id',
        'user_id',
        'role',
        'status',
        'tags',
        'permission_profile_id',
    ];

    protected function casts(): array
    {
        return [
            'role' => MembershipRole::class,
            'status' => MembershipStatus::class,
            'tags' => 'array',
        ];
    }

    public function isActive(): bool
    {
        return $this->status === MembershipStatus::Active;
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function permissionProfile(): BelongsTo
    {
        return $this->belongsTo(PermissionProfile::class);
    }
}
