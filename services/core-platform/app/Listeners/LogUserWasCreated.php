<?php

declare(strict_types=1);

namespace App\Listeners;

use App\Events\UserWasCreated;
use Illuminate\Support\Facades\Log;

final class LogUserWasCreated
{
    public function handle(UserWasCreated $event): void
    {
        Log::info('user.created', [
            'user_id' => $event->user->id,
            'email' => $event->user->email,
        ]);
    }
}
