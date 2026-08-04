<?php

declare(strict_types=1);

namespace App\Http\Requests\Permissions;

use App\Domain\Shared\PermissionCapability;
use App\Domain\Shared\PermissionProfileScope;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class CreatePermissionProfileRequest extends FormRequest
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
            'name' => ['required', 'string', 'max:120'],
            'description' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'scope' => ['required', 'string', Rule::enum(PermissionProfileScope::class)],
            'capabilities' => ['required', 'array', 'min:1'],
            'capabilities.*' => [Rule::in(PermissionCapability::values())],
            'grants_platform_super' => ['sometimes', 'boolean'],
            'visible_to_client' => ['sometimes', 'boolean'],
            // Only meaningful (and only honored) when scope=platform.
            'tenant_ids' => ['sometimes', 'array'],
            'tenant_ids.*' => ['string', 'exists:tenants,id'],
        ];
    }
}
