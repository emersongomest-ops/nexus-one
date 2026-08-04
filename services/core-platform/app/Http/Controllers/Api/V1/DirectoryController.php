<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Shared\ChatTag;
use App\Http\Controllers\Controller;
use App\Models\Tenant;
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

        [$limit, $offset] = $this->pagination();
        $rows = $this->memberships->listActiveDirectoryForTenant($tenant->id, $limit, $offset)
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
            'meta' => ['limit' => $limit, 'offset' => $offset, 'has_more' => $rows->count() >= $limit],
        ]);
    }

    public function platform(): JsonResponse
    {
        $user = request()->user();
        abort_if($user === null, 401);
        Gate::authorize('viewPlatformDirectory');

        [$limit, $offset] = $this->pagination();
        $rows = $this->memberships->listPlatformDirectory($limit, $offset)->values();

        return response()->json([
            'data' => $rows,
            'tag_catalog' => ChatTag::ALLOWED,
            'meta' => ['limit' => $limit, 'offset' => $offset, 'has_more' => $rows->count() >= $limit],
        ]);
    }

    /**
     * @return array{0: int, 1: int} [limit, offset] — quality review finding: these listings
     * used to be a plain unbounded get(); every caller now pages, even if the UI itself
     * doesn't expose paging controls yet.
     */
    private function pagination(): array
    {
        $limit = min(
            max(1, (int) request()->integer('limit', TenantMembershipService::DEFAULT_PAGE_SIZE)),
            TenantMembershipService::MAX_PAGE_SIZE,
        );
        $offset = max(0, (int) request()->integer('offset', 0));

        return [$limit, $offset];
    }
}
