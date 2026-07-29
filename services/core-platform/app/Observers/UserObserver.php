<?php

declare(strict_types=1);

namespace App\Observers;

use App\Models\User;
use Illuminate\Support\Facades\Log;

/** Eloquent observer — single hook for user.created (RN-CORE-001). */
final class UserObserver
{
    public function created(User $user): void
    {
        Log::info('user.created', [
            'user_id' => $user->id,
            'email' => $user->email,
        ]);
    }
}
