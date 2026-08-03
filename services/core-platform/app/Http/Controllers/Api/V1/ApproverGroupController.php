<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Shared\ErrorCode;
use App\Http\Controllers\Controller;
use App\Http\Requests\Org\UpsertNamedGroupRequest;
use App\Http\Resources\V1\NamedGroupResource;
use App\Models\ApproverGroup;
use App\Models\Tenant;
use App\Support\Org\TenantMemberIds;
use App\Support\Tenant\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;

final class ApproverGroupController extends Controller
{
    public function __construct(
        private readonly TenantMemberIds $memberIds,
    ) {}

    public function index(): AnonymousResourceCollection
    {
        $this->viewableTenant();

        return NamedGroupResource::collection(
            ApproverGroup::query()->with('users')->orderBy('name')->get(),
        );
    }

    public function store(UpsertNamedGroupRequest $request): JsonResponse
    {
        $tenant = $this->manageableTenant();
        $ids = $this->memberIds->assertActiveMembers(
            $tenant->id,
            $request->array('user_ids'),
        );

        $group = new ApproverGroup([
            'id' => (string) Str::ulid(),
            'name' => $request->string('name')->toString(),
            'description' => $request->filled('description')
                ? $request->string('description')->toString()
                : null,
        ]);
        $group->save();
        $group->users()->sync($ids);

        return (new NamedGroupResource($group->load('users')))
            ->response()
            ->setStatusCode(201);
    }

    public function update(UpsertNamedGroupRequest $request, string $group): NamedGroupResource|JsonResponse
    {
        $tenant = $this->manageableTenant();
        $model = ApproverGroup::query()->whereKey($group)->first();
        if ($model === null) {
            return $this->notFound();
        }

        $model->name = $request->string('name')->toString();
        $model->description = $request->filled('description')
            ? $request->string('description')->toString()
            : null;
        $model->save();

        if ($request->exists('user_ids')) {
            $ids = $this->memberIds->assertActiveMembers(
                $tenant->id,
                $request->array('user_ids'),
            );
            $model->users()->sync($ids);
        }

        return new NamedGroupResource($model->load('users'));
    }

    public function destroy(string $group): JsonResponse
    {
        $this->manageableTenant();
        $model = ApproverGroup::query()->whereKey($group)->first();
        if ($model === null) {
            return $this->notFound();
        }
        $model->delete();

        return response()->json(['ok' => true]);
    }

    private function viewableTenant(): Tenant
    {
        $tenantId = TenantContext::id();
        abort_if($tenantId === null, 400);
        $tenant = Tenant::query()->findOrFail($tenantId);
        Gate::authorize('view', $tenant);

        return $tenant;
    }

    private function manageableTenant(): Tenant
    {
        $tenantId = TenantContext::id();
        abort_if($tenantId === null, 400);
        $tenant = Tenant::query()->findOrFail($tenantId);
        Gate::authorize('manageMembers', $tenant);

        return $tenant;
    }

    private function notFound(): JsonResponse
    {
        return response()->json([
            'message' => 'Approver group not found.',
            'error' => ErrorCode::ApproverGroupNotFound->value,
        ], 404);
    }
}
