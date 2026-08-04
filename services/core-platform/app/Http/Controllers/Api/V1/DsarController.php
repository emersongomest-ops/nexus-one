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
                'satellites' => 'Core snapshot; full satellite erase via ADR-NX-029/033 fan-out on erasure',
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
        $subjectEmail = (string) $user->email;
        $subjectName = (string) $user->name;
        $correlationId = $request->header('X-Correlation-Id');

        $avatarPath = $user->avatar_path;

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
                'cpf' => null,
                'avatar_path' => null,
                'remember_token' => null,
                'email_verified_at' => null,
                'is_platform_super' => false,
                'platform_diagnostics' => false,
            ])->save();

            \App\Models\UserActivityEvent::query()->where('user_id', $userId)->delete();
        });

        if ($avatarPath) {
            \Illuminate\Support\Facades\Storage::disk('public')->delete($avatarPath);
        }

        $satellites = $this->satelliteErasure->fanout(
            $userId,
            is_string($correlationId) ? $correlationId : null,
            [
                'email' => $subjectEmail,
                'name' => $subjectName,
            ],
        );
        $satellitesComplete = $this->satelliteErasure->allConfirmed($satellites);

        // "erased" only ever meant the Core record (PII, credentials, memberships) — that part
        // is always true here because it just ran inside the transaction above. It must NOT be
        // read as "erasure is fully done everywhere": if any satellite is not "ok", personal
        // data may still exist in that service, so the response says so explicitly instead of
        // reporting a false positive to a DPO/compliance reviewer.
        return response()->json([
            'core_erased' => true,
            'satellites_complete' => $satellitesComplete,
            'status' => $satellitesComplete ? 'complete' : 'partial',
            'user_id' => $userId,
            'message' => $satellitesComplete
                ? 'Account anonymized in Core and confirmed erased in every satellite service. Re-authenticate is required.'
                : 'Account anonymized in Core. One or more satellite services did NOT confirm erasure — see "satellites" for which ones and retry/investigate before considering this DSAR request closed.',
            'satellites' => $satellites,
        ]);
    }
}
