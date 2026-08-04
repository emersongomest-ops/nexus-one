<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\Internal;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * ADR-NX-029 — Core DSAR fan-out target. Subscriptions/usage here are keyed by tenant_id
 * only (no per-user email/name/contact column — see docs/engineering/MONEY_PATH_MATRIX.md
 * and the billing migrations), so there is no duplicated PII belonging to a specific DSAR
 * subject to erase. This endpoint still must exist and answer "ok" so a DSAR fan-out never
 * has to guess whether billing was skipped, unreachable, or genuinely has nothing to erase.
 */
final class ErasureController
{
    public function __invoke(Request $request): JsonResponse
    {
        $expected = (string) config('nexus.internal_token', '');
        if ($expected === '') {
            return response()->json([
                'message' => 'Internal service token not configured.',
                'error' => 'INTERNAL_TOKEN_MISSING',
            ], 503);
        }

        $provided = (string) $request->header('X-Nexus-Internal-Token', '');
        if ($provided === '' || ! hash_equals($expected, $provided)) {
            return response()->json([
                'message' => 'Invalid internal service token.',
                'error' => 'UNAUTHORIZED',
            ], 401);
        }

        $userId = trim((string) $request->input('user_id', ''));
        if ($userId === '' || strlen($userId) > 64) {
            return response()->json([
                'message' => 'user_id is required.',
                'error' => 'VALIDATION_ERROR',
            ], 422);
        }

        return response()->json([
            'erased' => true,
            'service' => (string) config('nexus.service', 'billing'),
            'user_id' => $userId,
            'note' => 'no_pii_duplicated_subscriptions_are_tenant_scoped_not_user_scoped',
        ]);
    }
}
