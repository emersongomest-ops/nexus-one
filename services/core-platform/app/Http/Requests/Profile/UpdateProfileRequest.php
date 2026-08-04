<?php

declare(strict_types=1);

namespace App\Http\Requests\Profile;

use App\Support\Validation\Cpf;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

final class UpdateProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:2', 'max:120'],
            // Real checksum validation (App\Support\Validation\Cpf), not just "11 digits" —
            // stored encrypted (ADR-NX-021), never returned to anyone but the owning user.
            'cpf' => ['sometimes', 'nullable', 'string'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $cpf = $this->input('cpf');
            if (is_string($cpf) && trim($cpf) !== '' && ! Cpf::isValid($cpf)) {
                $validator->errors()->add('cpf', 'Invalid CPF.');
            }
        });
    }
}
