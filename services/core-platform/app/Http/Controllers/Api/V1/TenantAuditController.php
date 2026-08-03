<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Models\TenantMembership;
use App\Models\UserActivityEvent;
use App\Support\Tenant\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

/**
 * Tenant-wide audit feed for owner/admin (T7) — distinct from /v1/me/activity (self-only).
 */
final class TenantAuditController extends Controller
{
    public function index(): JsonResponse
    {
        $tenantId = TenantContext::id();
        abort_if($tenantId === null || $tenantId === '', 400, 'Tenant context required.');

        $tenant = Tenant::query()->whereKey($tenantId)->firstOrFail();
        Gate::authorize('manageMembers', $tenant);

        $limitRaw = (int) request()->integer('limit', 40);
        $limit = max(1, min(100, $limitRaw));
        $offset = max(0, (int) request()->integer('offset', 0));
        $type = trim((string) request()->query('type', ''));

        $memberIds = TenantMembership::query()
            ->where('tenant_id', $tenant->id)
            ->pluck('user_id')
            ->all();

        $query = UserActivityEvent::query()
            ->with(['user:id,name,email'])
            ->where(function ($q) use ($tenant, $memberIds): void {
                $q->where('tenant_id', $tenant->id);
                if ($memberIds !== []) {
                    $q->orWhere(function ($inner) use ($memberIds): void {
                        $inner->whereNull('tenant_id')->whereIn('user_id', $memberIds);
                    });
                }
            })
            ->orderByDesc('created_at')
            ->orderByDesc('id');

        if ($type !== '') {
            $query->where('type', $type);
        }

        $rows = $query->offset($offset)->limit($limit)->get();

        return response()->json([
            'data' => $rows->map(static function (UserActivityEvent $row): array {
                return [
                    'id' => $row->id,
                    'user_id' => $row->user_id,
                    'user_name' => $row->user?->name,
                    'user_email' => $row->user?->email,
                    'tenant_id' => $row->tenant_id,
                    'type' => $row->type,
                    'meta' => $row->meta,
                    'created_at' => $row->created_at?->toIso8601String(),
                ];
            })->values(),
            'meta' => [
                'limit' => $limit,
                'offset' => $offset,
                'has_more' => $rows->count() >= $limit,
            ],
        ]);
    }

    /** LOG-01 — discover distinct activity types for this tenant (filter UI). */
    public function types(): JsonResponse
    {
        $tenantId = TenantContext::id();
        abort_if($tenantId === null || $tenantId === '', 400, 'Tenant context required.');

        $tenant = Tenant::query()->whereKey($tenantId)->firstOrFail();
        Gate::authorize('manageMembers', $tenant);

        $memberIds = TenantMembership::query()
            ->where('tenant_id', $tenant->id)
            ->pluck('user_id')
            ->all();

        $types = UserActivityEvent::query()
            ->where(function ($q) use ($tenant, $memberIds): void {
                $q->where('tenant_id', $tenant->id);
                if ($memberIds !== []) {
                    $q->orWhere(function ($inner) use ($memberIds): void {
                        $inner->whereNull('tenant_id')->whereIn('user_id', $memberIds);
                    });
                }
            })
            ->distinct()
            ->orderBy('type')
            ->pluck('type')
            ->values()
            ->all();

        return response()->json([
            'data' => $types,
            'catalog' => [
                'auth.login',
                'auth.logout',
                'membership.invited',
                'membership.revoked',
            ],
        ]);
    }
}
