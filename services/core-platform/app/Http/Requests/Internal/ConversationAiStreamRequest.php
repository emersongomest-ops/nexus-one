<?php

declare(strict_types=1);

namespace App\Http\Requests\Internal;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class ConversationAiStreamRequest extends FormRequest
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
            'conversation_id' => ['required', 'string', 'max:120'],
            'phase' => ['required', 'string', Rule::in(['meta', 'token', 'done', 'error'])],
            'stream_id' => ['nullable', 'string', 'max:64'],
            'correlation_id' => ['nullable', 'string', 'max:128'],
            'text' => ['nullable', 'string', 'max:4000'],
            'answer' => ['nullable', 'string', 'max:20000'],
            'title' => ['nullable', 'string', 'max:200'],
            'message' => ['nullable', 'string', 'max:2000'],
            'error' => ['nullable', 'string', 'max:64'],
        ];
    }
}
