<?php

declare(strict_types=1);

namespace App\Observers;

use App\Events\UserWasCreated;
use App\Models\User;

/** Eloquent hook → domain event (RN-CORE-001). Logging lives in Listener. */
final class UserObserver
{
    public function created(User $user): void
    {
        UserWasCreated::dispatch($user);
    }
}
