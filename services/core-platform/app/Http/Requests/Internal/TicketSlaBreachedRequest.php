<?php

declare(strict_types=1);

namespace App\Http\Requests\Internal;

use Illuminate\Foundation\Http\FormRequest;

final class TicketSlaBreachedRequest extends FormRequest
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
            'status' => ['required', 'string', 'in:sla_breached'],
            'correlation_id' => ['nullable', 'string', 'max:128'],
        ];
    }
}
