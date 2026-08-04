<?php

declare(strict_types=1);

namespace App\Models;

use App\Domain\Shared\PermissionProfileScope;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

/**
 * Custom permission profile (product request: "tela para criar permissões e perfis").
 * Deliberately not tenant-scoped via BelongsToTenant — see the creating migration's docblock
 * for why. Which tenants may use a profile is entirely determined by `tenants()` below.
 */
class PermissionProfile extends Model
{
    /** @use HasFactory<\Database\Factories\PermissionProfileFactory> */
    use HasFactory;
    use HasUlids;

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'name',
        'description',
        'scope',
        'owner_tenant_id',
        'created_by_user_id',
        'grants_platform_super',
        'visible_to_client',
        'capabilities',
    ];

    protected function casts(): array
    {
        return [
            'scope' => PermissionProfileScope::class,
            'grants_platform_super' => 'boolean',
            'visible_to_client' => 'boolean',
            'capabilities' => 'array',
        ];
    }

    public function ownerTenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class, 'owner_tenant_id');
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_user_id');
    }

    /** Tenants allowed to use this profile — the single source of truth for visibility/scope. */
    public function tenants(): BelongsToMany
    {
        return $this->belongsToMany(Tenant::class, 'permission_profile_tenants')
            ->withTimestamps();
    }
}
