<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Shared\ChatTag;
use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Policies\TenantPolicy;
use App\Support\Tenant\TenantContext;
use App\Support\Tenant\TenantMembershipService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

/** Chat directory — peers without manageMembers privilege (ADR-NX-036 tags/attrs). */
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
            ->map(static function ($m): array {
                $user = $m->user;

                return [
                    'user_id' => (int) $m->user_id,
                    'email' => $user?->email,
                    'name' => $user?->name,
                    'role' => $m->role->value,
                    'status' => $m->status->value,
                    'tenant_id' => $m->tenant_id,
                    'tags' => ChatTag::sanitize(is_array($m->tags) ? $m->tags : []),
                    'attrs' => [
                        'platform_super' => (bool) ($user?->is_platform_super ?? false),
                        'diagnostics' => (bool) ($user?->platform_diagnostics ?? false),
                    ],
                ];
            })
            ->values();

        return response()->json([
            'data' => $rows,
            'tag_catalog' => ChatTag::ALLOWED,
        ]);
    }

    public function platform(): JsonResponse
    {
        $user = request()->user();
        abort_if($user === null, 401);
        abort_unless(
            app(TenantPolicy::class)->viewPlatformDirectory($user),
            403,
        );

        $rows = $this->memberships->listPlatformDirectory()->values();

        return response()->json([
            'data' => $rows,
            'tag_catalog' => ChatTag::ALLOWED,
        ]);
    }
}
