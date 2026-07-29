<?php

declare(strict_types=1);

namespace App\Notifications;

use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;

/**
 * Queued password reset mail — keeps HTTP request O(1) (Laravel 13 notifications).
 */
final class QueuedResetPasswordNotification extends ResetPassword implements ShouldQueue
{
    use Queueable;
}
