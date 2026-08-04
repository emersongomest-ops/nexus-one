<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Membership\PlatformSuperGrantForbiddenException;
use App\Domain\Shared\ErrorCode;
use App\Domain\Shared\PermissionCapability;
use App\Domain\Shared\PermissionProfileScope;
use App\Http\Controllers\Controller;
use App\Http\Requests\Permissions\CreatePermissionProfileRequest;
use App\Http\Requests\Permissions\UpdatePermissionProfileRequest;
use App\Http\Resources\V1\PermissionProfileResource;
use App\Models\PermissionProfile;
use App\Models\Tenant;
use App\Support\Authz\PermissionProfilePolicy;
use App\Support\Authz\PermissionProfileService;
use App\Support\Authz\PlatformAbac;
use App\Support\Tenant\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

final class PermissionProfileController extends Controller
{
    public function __construct(
        private readonly PermissionProfileService $profiles,
        private readonly PermissionProfilePolicy $policy,
        private readonly PlatformAbac $abac,
    ) {}

    /** Profiles usable in the current tenant, filtered by viewer level. */
    public function index(): AnonymousResourceCollection|JsonResponse
    {
        $tenant = $this->authorizedTenant();
        $actor = request()->user();
        abort_if($actor === null, 401);

        return PermissionProfileResource::collection(
            $this->profiles->listForTenant($tenant, $actor),
        );
    }

    /** Every profile on the platform, unfiltered — platform.super only. */
    public function platform(): AnonymousResourceCollection|JsonResponse
    {
        $actor = request()->user();
        abort_if($actor === null, 401);
        abort_unless($this->abac->isPlatformSuper($actor), 403);

        return PermissionProfileResource::collection($this->profiles->listAll());
    }

    /** Allowlisted capability strings + labels the UI can render as checkboxes. */
    public function capabilities(): JsonResponse
    {
        return response()->json(['data' => PermissionCapability::values()]);
    }

    public function store(CreatePermissionProfileRequest $request): JsonResponse
    {
        $tenant = $this->authorizedTenant();
        $actor = $request->user();
        abort_if($actor === null, 401);

        try {
            $profile = $this->profiles->create(
                actor: $actor,
                currentTenant: $tenant,
                name: $request->string('name')->toString(),
                description: $request->filled('description') ? $request->string('description')->toString() : null,
                scope: PermissionProfileScope::from($request->string('scope')->toString()),
                capabilities: $request->array('capabilities'),
                grantsPlatformSuper: $request->boolean('grants_platform_super'),
                visibleToClient: $request->boolean('visible_to_client'),
                tenantIds: $request->array('tenant_ids'),
            );
        } catch (PlatformSuperGrantForbiddenException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'error' => ErrorCode::PlatformSuperGrantForbidden->value,
            ], 403);
        }

        return (new PermissionProfileResource($profile))->response()->setStatusCode(201);
    }

    public function update(UpdatePermissionProfileRequest $request, string $profile): PermissionProfileResource|JsonResponse
    {
        $tenant = $this->authorizedTenant();
        $actor = $request->user();
        abort_if($actor === null, 401);

        $model = $this->findVisible($tenant, $actor, $profile);
        if ($model === null) {
            return $this->notFound();
        }

        try {
            $updated = $this->profiles->update(
                actor: $actor,
                profile: $model,
                currentTenantId: $tenant->id,
                name: $request->filled('name') ? $request->string('name')->toString() : null,
                description: $request->exists('description') ? $request->input('description') : null,
                capabilities: $request->exists('capabilities') ? $request->array('capabilities') : null,
                visibleToClient: $request->has('visible_to_client') ? $request->boolean('visible_to_client') : null,
                tenantIds: $request->exists('tenant_ids') ? $request->array('tenant_ids') : null,
            );
        } catch (PlatformSuperGrantForbiddenException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'error' => ErrorCode::PlatformSuperGrantForbidden->value,
            ], 403);
        }

        return new PermissionProfileResource($updated);
    }

    public function destroy(string $profile): JsonResponse
    {
        $tenant = $this->authorizedTenant();
        $actor = request()->user();
        abort_if($actor === null, 401);

        $model = $this->findVisible($tenant, $actor, $profile);
        if ($model === null) {
            return $this->notFound();
        }

        try {
            $this->profiles->delete($actor, $model, $tenant->id);
        } catch (PlatformSuperGrantForbiddenException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'error' => ErrorCode::PlatformSuperGrantForbidden->value,
            ], 403);
        }

        return response()->json(['deleted' => true, 'id' => $profile]);
    }

    private function findVisible(Tenant $tenant, \App\Models\User $actor, string $id): ?PermissionProfile
    {
        $model = PermissionProfile::query()
            ->whereHas('tenants', fn ($q) => $q->where('tenants.id', $tenant->id))
            ->with(['ownerTenant:id,name', 'createdBy:id,name,email', 'tenants:id,name'])
            ->find($id);

        if ($model === null || ! $this->policy->visibleTo($actor, $model)) {
            return null;
        }

        return $model;
    }

    private function notFound(): JsonResponse
    {
        return response()->json([
            'message' => 'Permission profile not found.',
            'error' => ErrorCode::PermissionProfileNotFound->value,
        ], 404);
    }

    private function authorizedTenant(): Tenant
    {
        $tenantId = TenantContext::id();
        abort_if($tenantId === null, 400);

        $tenant = Tenant::query()->findOrFail($tenantId);
        $actor = request()->user();
        abort_if($actor === null, 401);
        abort_unless($this->policy->manage($actor, $tenant), 403);

        return $tenant;
    }
}
