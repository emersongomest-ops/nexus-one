<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Policies\TenantPolicy;
use App\Support\Tenant\TenantContext;
use App\Support\Tenant\TenantMembershipService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

/** Chat directory — peers without manageMembers privilege. */
final class DirectoryController extends Controller
{
    public function __construct(
        private readonly TenantMembershipService $memberships,
    ) {}

    public function tenant(): JsonResponse
    {
        $tenantId = TenantContext::id();
        abort_if($tenantId === null, 400);
        $tenant = Tenant::query()->findOrFail($tenantId);
        Gate::authorize('viewDirectory', $tenant);

        $rows = $this->memberships->listActiveDirectoryForTenant($tenant->id)
            ->map(static fn ($m): array => [
                'user_id' => (int) $m->user_id,
                'email' => $m->user?->email,
                'name' => $m->user?->name,
                'role' => $m->role->value,
                'status' => $m->status->value,
                'tenant_id' => $m->tenant_id,
            ])
            ->values();

        return response()->json(['data' => $rows]);
    }

    public function platform(): JsonResponse
    {
        $user = request()->user();
        abort_if($user === null, 401);
        abort_unless(
            app(TenantPolicy::class)->viewPlatformDirectory($user),
            403,
        );

        return response()->json([
            'data' => $this->memberships->listPlatformDirectory()->values(),
        ]);
    }
}
