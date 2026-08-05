<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Application\Membership\InviteTenantMemberAction;
use App\Application\Membership\RevokeTenantMembershipAction;
use App\Application\Membership\UpdateTenantMembershipAction;
use App\Domain\Membership\CapabilityDeniedException;
use App\Domain\Membership\LastOwnerRequiredException;
use App\Domain\Membership\MembershipAlreadyExistsException;
use App\Domain\Membership\RoleCapExceededException;
use App\Domain\Membership\SeatLimitExceededException;
use App\Domain\Shared\ErrorCode;
use App\Domain\Shared\MembershipRole;
use App\Domain\Shared\MembershipStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Membership\InviteMemberRequest;
use App\Http\Requests\Membership\UpdateMemberRequest;
use App\Http\Resources\V1\TenantMembershipResource;
use App\Models\Tenant;
use App\Support\Tenant\TenantContext;
use App\Support\Tenant\TenantMembershipService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

final class TenantMembershipController extends Controller
{
    public function __construct(
        private readonly TenantMembershipService $memberships,
        private readonly InviteTenantMemberAction $invite,
        private readonly UpdateTenantMembershipAction $update,
        private readonly RevokeTenantMembershipAction $revoke,
    ) {}

    public function index(): AnonymousResourceCollection|JsonResponse
    {
        $tenant = $this->authorizedTenant();
        $limit = (int) request()->integer('limit', \App\Support\Tenant\TenantMembershipService::DEFAULT_PAGE_SIZE);
        $offset = max(0, (int) request()->integer('offset', 0));

        $rows = $this->memberships->listForTenant($tenant->id, $limit, $offset);

        return TenantMembershipResource::collection($rows)->additional([
            'meta' => [
                'limit' => min(max(1, $limit), \App\Support\Tenant\TenantMembershipService::MAX_PAGE_SIZE),
                'offset' => $offset,
                'has_more' => $rows->count() >= min(max(1, $limit), \App\Support\Tenant\TenantMembershipService::MAX_PAGE_SIZE),
            ],
        ]);
    }

    public function store(InviteMemberRequest $request): JsonResponse
    {
        $tenant = $this->authorizedTenant();
        $actor = $request->user();
        abort_if($actor === null, 401);

        try {
            $membership = $this->invite->execute(
                actor: $actor,
                tenantId: $tenant->id,
                email: $request->string('email')->toString(),
                role: MembershipRole::from($request->string('role')->toString()),
                password: $request->filled('password') ? $request->string('password')->toString() : null,
                grantPlatformSuper: $request->boolean('is_platform_super'),
                name: $request->filled('name') ? $request->string('name')->toString() : null,
                cpf: $request->filled('cpf') ? $request->string('cpf')->toString() : null,
                jobTitle: $request->filled('job_title') ? $request->string('job_title')->toString() : null,
                teamId: $request->filled('team_id') ? $request->string('team_id')->toString() : null,
                permissionProfileId: $request->filled('permission_profile_id')
                    ? $request->string('permission_profile_id')->toString()
                    : null,
            );
        } catch (MembershipAlreadyExistsException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'error' => ErrorCode::MembershipExists->value,
            ], 409);
        } catch (RoleCapExceededException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'error' => ErrorCode::RoleCapExceeded->value,
            ], 403);
        } catch (CapabilityDeniedException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'error' => ErrorCode::CapabilityDenied->value,
            ], 403);
        } catch (SeatLimitExceededException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'error' => ErrorCode::SeatLimitExceeded->value,
            ], 422);
        }

        return (new TenantMembershipResource($membership))
            ->response()
            ->setStatusCode(201);
    }

    public function update(UpdateMemberRequest $request, string $membership): TenantMembershipResource|JsonResponse
    {
        $tenant = $this->authorizedTenant();
        $actor = $request->user();
        abort_if($actor === null, 401);
        $model = $this->update->findInTenant($tenant->id, $membership);

        if ($model === null) {
            return response()->json([
                'message' => 'Membership not found.',
                'error' => ErrorCode::MembershipNotFound->value,
            ], 404);
        }

        try {
            $updated = $this->update->execute(
                actor: $actor,
                membership: $model,
                role: $request->filled('role')
                    ? MembershipRole::from($request->string('role')->toString())
                    : null,
                status: $request->filled('status')
                    ? MembershipStatus::from($request->string('status')->toString())
                    : null,
                tags: $request->exists('tags')
                    ? $request->input('tags')
                    : null,
                jobTitle: $request->exists('job_title')
                    ? ($request->filled('job_title') ? $request->string('job_title')->toString() : null)
                    : null,
                jobTitleProvided: $request->exists('job_title'),
                permissionProfileId: $request->exists('permission_profile_id')
                    ? ($request->filled('permission_profile_id')
                        ? $request->string('permission_profile_id')->toString()
                        : null)
                    : null,
                permissionProfileProvided: $request->exists('permission_profile_id'),
            );
        } catch (LastOwnerRequiredException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'error' => ErrorCode::LastOwnerRequired->value,
            ], 422);
        } catch (RoleCapExceededException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'error' => ErrorCode::RoleCapExceeded->value,
            ], 403);
        } catch (CapabilityDeniedException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'error' => ErrorCode::CapabilityDenied->value,
            ], 403);
        }

        return new TenantMembershipResource($updated);
    }

    public function destroy(string $membership): TenantMembershipResource|JsonResponse
    {
        $tenant = $this->authorizedTenant();
        $actor = request()->user();
        abort_if($actor === null, 401);
        $model = $this->update->findInTenant($tenant->id, $membership);

        if ($model === null) {
            return response()->json([
                'message' => 'Membership not found.',
                'error' => ErrorCode::MembershipNotFound->value,
            ], 404);
        }

        try {
            $revoked = $this->revoke->execute($actor, $model);
        } catch (LastOwnerRequiredException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'error' => ErrorCode::LastOwnerRequired->value,
            ], 422);
        } catch (CapabilityDeniedException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'error' => ErrorCode::CapabilityDenied->value,
            ], 403);
        }

        return new TenantMembershipResource($revoked);
    }

    private function authorizedTenant(): Tenant
    {
        $tenantId = TenantContext::id();
        abort_if($tenantId === null, 400);

        $tenant = Tenant::query()->findOrFail($tenantId);
        Gate::authorize('manageMembers', $tenant);

        return $tenant;
    }
}
