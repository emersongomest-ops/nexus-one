<?php

declare(strict_types=1);

namespace App\Http\Resources\V1;

use App\Models\ApproverGroup;
use App\Models\Sector;
use App\Models\Team;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Team|ApproverGroup|Sector */
final class NamedGroupResource extends JsonResource
{
    public static $wrap = null;

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $users = $this->relationLoaded('users')
            ? $this->users->map(static fn ($u) => [
                'id' => (int) $u->id,
                'name' => $u->name,
                'email' => $u->email,
            ])->values()->all()
            : [];

        return [
            'id' => $this->id,
            'tenant_id' => $this->tenant_id,
            'name' => $this->name,
            'description' => $this->description,
            'user_ids' => array_map(static fn (array $u) => $u['id'], $users),
            'users' => $users,
            'created_at' => optional($this->created_at)?->toIso8601String(),
            'updated_at' => optional($this->updated_at)?->toIso8601String(),
        ];
    }
}
