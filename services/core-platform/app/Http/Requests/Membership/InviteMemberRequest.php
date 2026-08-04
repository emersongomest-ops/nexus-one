<?php

declare(strict_types=1);

namespace App\Http\Requests\Membership;

use App\Domain\Shared\MembershipRole;
use App\Models\User;
use App\Support\Validation\Cpf;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\Validator;

final class InviteMemberRequest extends FormRequest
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
        $email = Str::lower(trim((string) $this->input('email', '')));
        $isNew = $email !== '' && User::query()->where('email', $email)->doesntExist();

        return [
            'email' => ['required', 'email', 'max:255'],
            'role' => ['required', 'string', Rule::enum(MembershipRole::class)],
            // USR-01: full name / CPF / password required only when provisioning a NEW account.
            // Existing emails keep anti-hijack (password never applied); see InviteTenantMemberAction.
            'name' => [$isNew ? 'required' : 'sometimes', 'nullable', 'string', 'min:3', 'max:120'],
            'cpf' => [$isNew ? 'required' : 'sometimes', 'nullable', 'string', 'max:18'],
            // REM4-02 / R4: equipe + cargo + perfil obrigatórios no include.
            'job_title' => ['required', 'string', 'min:2', 'max:120'],
            'password' => [
                Rule::requiredIf($isNew),
                'nullable',
                'string',
                'confirmed',
                Password::defaults(),
            ],
            'password_confirmation' => [$isNew ? 'required' : 'sometimes', 'nullable', 'string'],
            'team_id' => ['required', 'string', 'ulid', 'exists:teams,id'],
            'permission_profile_id' => [
                'required',
                'string',
                'ulid',
                'exists:permission_profiles,id',
            ],
            'is_platform_super' => ['sometimes', 'boolean'],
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
