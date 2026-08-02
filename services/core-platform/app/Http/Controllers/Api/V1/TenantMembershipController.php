<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Application\Membership\InviteTenantMemberAction;
use App\Application\Membership\RevokeTenantMembershipAction;
use App\Application\Membership\UpdateTenantMembershipAction;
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

        return TenantMembershipResource::collection(
            $this->memberships->listForTenant($tenant->id),
        );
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
                password: $request->string('password')->toString(),
                grantPlatformSuper: $request->boolean('is_platform_super'),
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
        }

        return new TenantMembershipResource($updated);
    }

    public function destroy(string $membership): TenantMembershipResource|JsonResponse
    {
        $tenant = $this->authorizedTenant();
        $model = $this->update->findInTenant($tenant->id, $membership);

        if ($model === null) {
            return response()->json([
                'message' => 'Membership not found.',
                'error' => ErrorCode::MembershipNotFound->value,
            ], 404);
        }

        try {
            $revoked = $this->revoke->execute($model);
        } catch (LastOwnerRequiredException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'error' => ErrorCode::LastOwnerRequired->value,
            ], 422);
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
