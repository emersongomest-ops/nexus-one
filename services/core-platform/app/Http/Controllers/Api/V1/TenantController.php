<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Shared\ErrorCode;
use App\Http\Controllers\Controller;
use App\Http\Requests\Tenant\StoreTenantRequest;
use App\Http\Requests\Tenant\UpdateTenantRequest;
use App\Http\Resources\V1\TenantResource;
use App\Models\Tenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;

/** ENV-01 — CRUD de ambientes restrito a platform.super. */
final class TenantController extends Controller
{
    public function index(): AnonymousResourceCollection
    {
        Gate::authorize('managePlatformTenants');

        return TenantResource::collection(
            Tenant::query()->orderBy('name')->get(),
        );
    }

    public function store(StoreTenantRequest $request): JsonResponse
    {
        Gate::authorize('managePlatformTenants');

        $tenant = Tenant::query()->create([
            'id' => (string) Str::ulid(),
            'name' => $request->string('name')->toString(),
            'slug' => $request->string('slug')->toString(),
            'status' => $request->input('status', 'active'),
            'plan_code' => $request->input('plan_code'),
            'seat_quota' => $request->input('seat_quota'),
        ]);

        return (new TenantResource($tenant))->response()->setStatusCode(201);
    }

    public function update(UpdateTenantRequest $request, string $tenant): TenantResource|JsonResponse
    {
        Gate::authorize('managePlatformTenants');

        $model = Tenant::query()->whereKey($tenant)->first();
        if ($model === null) {
            return $this->notFound();
        }

        $data = $request->validated();
        if ($data !== []) {
            $model->fill($data);
            $model->save();
        }

        return new TenantResource($model->refresh());
    }

    public function destroy(string $tenant): JsonResponse
    {
        Gate::authorize('managePlatformTenants');

        // Soft-close only: archive — avoid wiping memberships (non-destructive).
        $model = Tenant::query()->whereKey($tenant)->first();
        if ($model === null) {
            return $this->notFound();
        }

        $model->status = 'archived';
        $model->save();

        return response()->json(['ok' => true, 'id' => $model->id, 'status' => $model->status]);
    }

    private function notFound(): JsonResponse
    {
        return response()->json([
            'message' => 'Tenant not found.',
            'error' => ErrorCode::TenantNotFound->value,
        ], 404);
    }
}
