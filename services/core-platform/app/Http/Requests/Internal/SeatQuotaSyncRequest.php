<?php

declare(strict_types=1);

namespace App\Http\Requests\Internal;

use Illuminate\Foundation\Http\FormRequest;

final class SeatQuotaSyncRequest extends FormRequest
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
            'tenant_id' => ['required', 'string', 'max:64'],
            'max_seats' => ['required', 'integer', 'min:1', 'max:100000'],
            'source' => ['nullable', 'string', 'max:32'],
            'correlation_id' => ['nullable', 'string', 'max:128'],
        ];
    }
}
