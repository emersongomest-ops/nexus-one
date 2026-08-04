<?php

declare(strict_types=1);

namespace App\Http\Requests\Internal;

use Illuminate\Foundation\Http\FormRequest;

final class TicketOpenedRequest extends FormRequest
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
            'ticket_id' => ['required', 'string', 'max:64'],
            'subject' => ['required', 'string', 'max:255'],
            'team' => ['nullable', 'string', 'max:64'],
            'area' => ['nullable', 'string', 'max:64'],
            'correlation_id' => ['nullable', 'string', 'max:128'],
        ];
    }
}
