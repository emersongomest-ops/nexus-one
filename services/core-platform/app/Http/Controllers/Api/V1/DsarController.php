<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Shared\MembershipStatus;
use App\Models\PrivacyConsent;
use App\Models\TenantMembership;
use App\Models\User;
use App\Support\Privacy\SatelliteErasureFanout;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

final class DsarController
{
    public function __construct(
        private readonly SatelliteErasureFanout $satelliteErasure,
    ) {}
    public function export(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $memberships = TenantMembership::query()
            ->where('user_id', $user->id)
            ->get(['id', 'tenant_id', 'role', 'status', 'created_at', 'updated_at']);

        $consents = PrivacyConsent::query()
            ->where('user_id', $user->id)
            ->get(['policy_version', 'purpose', 'accepted_at', 'created_at']);

        return response()->json([
            'exported_at' => now()->toIso8601String(),
            'subject' => [
                'user_id' => $user->id,
                'email' => $user->email,
                'name' => $user->name,
                'email_verified_at' => $user->email_verified_at?->toIso8601String(),
                'created_at' => $user->created_at?->toIso8601String(),
            ],
            'memberships' => $memberships,
            'privacy_consents' => $consents,
            'notes' => [
                'classification' => 'export includes Interno/Confidencial profile fields; encrypted fields omitted as ciphertext',
                'satellites' => 'Core snapshot; chat/AI erase via ADR-NX-029 fan-out on erasure',
            ],
        ]);
    }

    public function erase(Request $request): JsonResponse
    {
        if ($request->boolean('confirm') !== true) {
            return response()->json([
                'message' => 'Erasure requires confirm: true.',
                'error' => 'CONFIRMATION_REQUIRED',
            ], 422);
        }

        /** @var User $user */
        $user = $request->user();
        $userId = (int) $user->id;
        $correlationId = $request->header('X-Correlation-Id');

        DB::transaction(function () use ($user, $userId): void {
            TenantMembership::query()
                ->where('user_id', $userId)
                ->update(['status' => MembershipStatus::Suspended->value]);

            $user->tokens()->delete();

            $user->forceFill([
                'name' => 'Erased User',
                'email' => "erased+{$userId}@erased.local",
                'password' => Hash::make(Str::random(64)),
                'notes_internal' => null,
                'support_pin' => null,
                'remember_token' => null,
                'email_verified_at' => null,
                'is_platform_super' => false,
                'platform_diagnostics' => false,
            ])->save();
        });

        $satellites = $this->satelliteErasure->fanout(
            $userId,
            is_string($correlationId) ? $correlationId : null,
        );

        return response()->json([
            'erased' => true,
            'user_id' => $userId,
            'message' => 'Account anonymized. Re-authenticate is required.',
            'satellites' => $satellites,
        ]);
    }
}
