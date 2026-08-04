<?php

declare(strict_types=1);

namespace App\Http\Resources\V1;

use App\Models\PermissionProfile;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin PermissionProfile */
final class PermissionProfileResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        /** @var PermissionProfile $p */
        $p = $this->resource;

        return [
            'id' => $p->id,
            'name' => $p->name,
            'description' => $p->description,
            'scope' => $p->scope->value,
            'owner_tenant_id' => $p->owner_tenant_id,
            'owner_tenant_name' => $p->ownerTenant?->name,
            'created_by_user_id' => (int) $p->created_by_user_id,
            'created_by_name' => $p->createdBy?->name,
            'grants_platform_super' => $p->grants_platform_super,
            'visible_to_client' => $p->visible_to_client,
            'capabilities' => $p->capabilities ?? [],
            'tenant_ids' => $p->tenants->pluck('id')->values(),
            'tenant_names' => $p->tenants->pluck('name')->values(),
            'created_at' => $p->created_at?->toIso8601String(),
            'updated_at' => $p->updated_at?->toIso8601String(),
        ];
    }
}
