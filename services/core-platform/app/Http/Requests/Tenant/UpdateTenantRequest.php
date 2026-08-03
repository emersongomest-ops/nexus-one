<?php

declare(strict_types=1);

namespace App\Http\Requests\Tenant;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class UpdateTenantRequest extends FormRequest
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
        $id = $this->route('tenant');

        return [
            'name' => ['sometimes', 'string', 'min:2', 'max:120'],
            'slug' => [
                'sometimes',
                'string',
                'min:2',
                'max:64',
                'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/',
                Rule::unique('tenants', 'slug')->ignore($id),
            ],
            'status' => ['sometimes', 'string', Rule::in(['active', 'suspended', 'archived'])],
            'plan_code' => ['nullable', 'string', 'max:64'],
            'seat_quota' => ['nullable', 'integer', 'min:1', 'max:100000'],
        ];
    }
}
