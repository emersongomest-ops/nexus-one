<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Internal;

use App\Http\Controllers\Controller;
use App\Http\Requests\Internal\SeatQuotaSyncRequest;
use App\Models\TenantSeatQuota;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Date;

/** ADR-NX-040 — Billing pushes plan max_seats after subscribe. */
final class SeatQuotaSyncController extends Controller
{
    public function store(SeatQuotaSyncRequest $request): JsonResponse
    {
        $tenantId = $request->string('tenant_id')->toString();
        $maxSeats = max(1, (int) $request->input('max_seats'));
        $source = $request->input('source');
        $source = is_string($source) && $source !== '' ? $source : 'billing_push';

        $row = TenantSeatQuota::query()->updateOrCreate(
            ['tenant_id' => $tenantId],
            [
                'max_seats' => $maxSeats,
                'source' => $source,
                'synced_at' => Date::now(),
            ],
        );

        return response()->json([
            'synced' => true,
            'tenant_id' => $row->tenant_id,
            'max_seats' => $row->max_seats,
            'source' => $row->source,
            'synced_at' => $row->synced_at?->toIso8601String(),
        ], 202);
    }
}
