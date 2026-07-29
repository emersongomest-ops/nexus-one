<?php

declare(strict_types=1);

namespace App\Models\Concerns;

use App\Support\Tenant\TenantContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Scope;
use RuntimeException;

/**
 * Global scope: rows limited to current TenantContext (RNF-NX-001).
 */
final class BelongsToTenantScope implements Scope
{
    public function apply(Builder $builder, Model $model): void
    {
        $tenantId = TenantContext::check();
        if ($tenantId === null) {
            return;
        }

        $builder->where($model->qualifyColumn('tenant_id'), $tenantId);
    }
}

trait BelongsToTenant
{
    public static function bootBelongsToTenant(): void
    {
        static::addGlobalScope(new BelongsToTenantScope);

        static::creating(function (Model $model): void {
            if ($model->getAttribute('tenant_id')) {
                return;
            }

            $tenantId = TenantContext::check();
            if ($tenantId === null) {
                throw new RuntimeException('Cannot create tenant-owned model without tenant context.');
            }

            $model->setAttribute('tenant_id', $tenantId);
        });
    }
}
