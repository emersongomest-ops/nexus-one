<?php

declare(strict_types=1);

namespace App\Application\Auth;

use App\Models\User;
use Laravel\Sanctum\PersonalAccessToken;

/** Revoke the current Sanctum access token. O(1) delete by token id. */
final class RevokeCurrentAccessTokenAction
{
    public function execute(?User $user): void
    {
        $token = $user?->currentAccessToken();

        if ($token instanceof PersonalAccessToken) {
            $token->delete();
        }
    }
}
