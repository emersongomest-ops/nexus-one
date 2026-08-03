<?php

declare(strict_types=1);

namespace App\Http\Resources\V1;

use App\Models\TenantMembership;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin TenantMembership
 */
final class TenantMembershipResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array{id: string, tenant_id: string, user_id: int, email: string|null, name: string|null, role: string, status: string}
     */
    public function toArray(Request $request): array
    {
        /** @var TenantMembership $m */
        $m = $this->resource;

        return [
            'id' => $m->id,
            'tenant_id' => $m->tenant_id,
            'user_id' => (int) $m->user_id,
            'email' => $m->user?->email,
            'name' => $m->user?->name,
            'job_title' => $m->user?->job_title,
            'role' => $m->role->value,
            'status' => $m->status->value,
            'permission_profile_id' => $m->permission_profile_id,
            'permission_profile_name' => $m->relationLoaded('permissionProfile')
                ? $m->permissionProfile?->name
                : null,
            'tags' => \App\Domain\Shared\ChatTag::sanitize(
                is_array($m->tags) ? $m->tags : [],
            ),
        ];
    }
}
