<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Models\PrivacyConsent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class PrivacyConsentController
{
    public const POLICY_VERSION = '2026-08-02';

    public const PURPOSE = 'platform_use';

    public function show(Request $request): JsonResponse
    {
        $user = $request->user();
        $row = PrivacyConsent::query()
            ->where('user_id', $user->id)
            ->where('policy_version', self::POLICY_VERSION)
            ->where('purpose', self::PURPOSE)
            ->first();

        return response()->json([
            'accepted' => $row !== null,
            'policy_version' => self::POLICY_VERSION,
            'purpose' => self::PURPOSE,
            'accepted_at' => $row?->accepted_at?->toIso8601String(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $row = PrivacyConsent::query()->updateOrCreate(
            [
                'user_id' => $user->id,
                'policy_version' => self::POLICY_VERSION,
                'purpose' => self::PURPOSE,
            ],
            [
                'accepted_at' => now(),
                'ip' => $request->ip(),
                'user_agent' => substr((string) $request->userAgent(), 0, 512) ?: null,
            ],
        );

        return response()->json([
            'accepted' => true,
            'policy_version' => $row->policy_version,
            'purpose' => $row->purpose,
            'accepted_at' => $row->accepted_at->toIso8601String(),
        ], 201);
    }
}
