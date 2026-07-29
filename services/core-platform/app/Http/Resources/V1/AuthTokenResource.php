<?php

declare(strict_types=1);

namespace App\Http\Resources\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * REST auth token response (ADR-NX-007 transport port).
 *
 * @property array{
 *     token: string,
 *     token_type: string,
 *     default_tenant_id: string,
 *     tenants: list<array{id: string, name: string, slug: string, role: string}>,
 *     user_id: int
 * } $resource
 */
final class AuthTokenResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array{token: string, token_type: string, default_tenant_id: string, tenants: list<array{id: string, name: string, slug: string, role: string}>}
     */
    public function toArray(Request $request): array
    {
        /** @var array{token: string, token_type: string, default_tenant_id: string, tenants: list<array{id: string, name: string, slug: string, role: string}>, user_id: int} $data */
        $data = $this->resource;

        return [
            'token' => $data['token'],
            'token_type' => $data['token_type'],
            'default_tenant_id' => $data['default_tenant_id'],
            'tenants' => $data['tenants'],
        ];
    }
}
