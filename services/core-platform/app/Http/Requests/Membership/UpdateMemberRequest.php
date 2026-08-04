<?php

declare(strict_types=1);

namespace App\Http\Requests\Membership;

use App\Domain\Shared\MembershipRole;
use App\Domain\Shared\MembershipStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class UpdateMemberRequest extends FormRequest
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
            'role' => ['sometimes', 'string', Rule::enum(MembershipRole::class)],
            'status' => ['sometimes', 'string', Rule::enum(MembershipStatus::class)],
            'tags' => ['sometimes', 'array', 'max:8'],
            'tags.*' => ['string', 'max:32'],
            'job_title' => ['sometimes', 'nullable', 'string', 'min:2', 'max:120'],
            'permission_profile_id' => [
                'sometimes',
                'nullable',
                'string',
                'ulid',
                'exists:permission_profiles,id',
            ],
        ];
    }
}
