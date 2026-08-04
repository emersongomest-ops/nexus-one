<?php

declare(strict_types=1);

namespace App\Http\Requests\Permissions;

use App\Domain\Shared\PermissionCapability;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class UpdatePermissionProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'string', 'max:120'],
            'description' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'capabilities' => ['sometimes', 'array', 'min:1'],
            'capabilities.*' => [Rule::in(PermissionCapability::values())],
            'visible_to_client' => ['sometimes', 'boolean'],
            'tenant_ids' => ['sometimes', 'array'],
            'tenant_ids.*' => ['string', 'exists:tenants,id'],
        ];
    }
}
