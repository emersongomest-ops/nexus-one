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
 *
 * Fail-closed by design: a query with no tenant context throws instead of silently running
 * unfiltered. The earlier fail-open behavior was safe under normal HTTP traffic (middleware
 * always sets the context before a controller runs) but was a footgun for any future
 * Job/Command/queue worker that touches these models outside a request — it would have
 * quietly returned every tenant's rows instead of erroring loudly. Genuine cross-tenant
 * reads (platform.super directory, etc.) already opt in explicitly via
 * ->withoutGlobalScope(BelongsToTenantScope::class) — see TenantMembershipService — so they
 * are unaffected by this change.
 */
final class BelongsToTenantScope implements Scope
{
    public function apply(Builder $builder, Model $model): void
    {
        $tenantId = TenantContext::check();
        if ($tenantId === null) {
            throw new RuntimeException(sprintf(
                'Tenant context is not set — refusing to run an unscoped query against %s. '.
                'If this is an intentional cross-tenant read, use ->withoutGlobalScope(%s::class) explicitly.',
                $model::class,
                self::class,
            ));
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
