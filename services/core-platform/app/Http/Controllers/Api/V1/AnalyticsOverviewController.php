<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Support\Analytics\AnalyticsOverviewProvider;
use App\Support\Tenant\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

final class AnalyticsOverviewController extends Controller
{
    public function __construct(
        private readonly AnalyticsOverviewProvider $catalog,
    ) {}

    public function __invoke(Request $request): JsonResponse
    {
        $tenantId = TenantContext::id();
        abort_if($tenantId === null, 400);

        Gate::authorize('view', Tenant::query()->findOrFail($tenantId));

        $period = (int) $request->integer('period', 30);
        if (! in_array($period, [7, 30, 90], true)) {
            $period = 30;
        }

        $payload = $this->catalog->overview($period);
        // live.* owned by ticket-intelligence / billing / analytics (ADR-NX-008) — not Core SQL.
        $payload['live'] = [
            'open_tickets' => null,
            'has_subscription' => null,
        ];

        return response()->json($payload);
    }
}
