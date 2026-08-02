<?php

declare(strict_types=1);

namespace App\Http\Requests\Internal;

use Illuminate\Foundation\Http\FormRequest;

final class ChatDmBroadcastRequest extends FormRequest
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
            'target_user_ids' => ['required', 'array', 'min:1', 'max:32'],
            'target_user_ids.*' => ['required', 'string', 'max:64'],
            'correlation_id' => ['nullable', 'string', 'max:128'],
            'message' => ['required', 'array'],
            'message.id' => ['required', 'string', 'max:64'],
            'message.from_user_id' => ['required', 'string', 'max:64'],
            'message.to_user_id' => ['required', 'string', 'max:64'],
            'message.body' => ['required', 'string', 'max:2000'],
            'message.created_at' => ['nullable', 'integer'],
            'message.batch_id' => ['nullable', 'string', 'max:64'],
            'message.audience' => ['nullable', 'string', 'max:64'],
        ];
    }
}
