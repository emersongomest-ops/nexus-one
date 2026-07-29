<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Concerns\BelongsToTenantScope;
use App\Models\Tenant;
use App\Models\TenantSubscription;
use App\Models\Ticket;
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
        $payload['live'] = [
            'open_tickets' => Ticket::query()
                ->withoutGlobalScope(BelongsToTenantScope::class)
                ->where('tenant_id', $tenantId)
                ->where('status', 'open')
                ->count(),
            'has_subscription' => TenantSubscription::query()
                ->withoutGlobalScope(BelongsToTenantScope::class)
                ->where('tenant_id', $tenantId)
                ->where('status', 'active')
                ->exists(),
        ];

        return response()->json($payload);
    }
}
