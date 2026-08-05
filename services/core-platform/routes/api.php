<?php

declare(strict_types=1);

use App\Http\Controllers\Api\V1\AuthTokenController;
use App\Http\Controllers\Api\V1\DsarController;
use App\Http\Controllers\Api\V1\MeController;
use App\Http\Controllers\Api\V1\Internal\ChatDmBroadcastController;
use App\Http\Controllers\Api\V1\Internal\SeatQuotaSyncController;
use App\Http\Controllers\Api\V1\Internal\ConversationAiBroadcastController;
use App\Http\Controllers\Api\V1\Internal\TicketOpenedBroadcastController;
use App\Http\Controllers\Api\V1\Internal\TicketSlaBroadcastController;
use App\Http\Controllers\Api\V1\PasswordResetController;
use App\Http\Controllers\Api\V1\PrivacyConsentController;
use App\Http\Controllers\Api\V1\TenantMembershipController;
use App\Http\Middleware\EnsureTenantContext;
use App\Http\Middleware\EnsureTenantMembership;
use App\Http\Middleware\VerifyInternalServiceToken;
use App\Support\Tenant\TenantContext;
use Illuminate\Support\Facades\Route;

Route::post('/v1/auth/token', [AuthTokenController::class, 'store'])
    ->middleware('throttle:auth-token');

Route::post('/v1/internal/tickets/sla-breached', [TicketSlaBroadcastController::class, 'store'])
    ->middleware([VerifyInternalServiceToken::class, 'throttle:60,1']);

/** SEC4-02 — ticket-intelligence calls this after opening a ticket; route was missing (404). */
Route::post('/v1/internal/tickets/opened', [TicketOpenedBroadcastController::class, 'store'])
    ->middleware([VerifyInternalServiceToken::class, 'throttle:60,1']);

Route::post('/v1/internal/ai/conversation-stream', [ConversationAiBroadcastController::class, 'store'])
    ->middleware([VerifyInternalServiceToken::class, 'throttle:120,1']);

Route::post('/v1/internal/chat/dm', [ChatDmBroadcastController::class, 'store'])
    ->middleware([VerifyInternalServiceToken::class, 'throttle:120,1']);

Route::post('/v1/internal/billing/seat-quota', [SeatQuotaSyncController::class, 'store'])
    ->middleware([VerifyInternalServiceToken::class, 'throttle:60,1']);

Route::post('/v1/auth/logout', [AuthTokenController::class, 'destroy'])
    ->middleware(['auth:sanctum', 'throttle:60,1']);

Route::post('/v1/auth/forgot-password', [PasswordResetController::class, 'forgot'])
    ->middleware('throttle:auth-password');

Route::post('/v1/auth/reset-password', [PasswordResetController::class, 'reset'])
    ->middleware('throttle:auth-password');

Route::middleware(EnsureTenantContext::class)->group(function (): void {
    Route::get('/v1/context', [MeController::class, 'context']);

    Route::middleware(['auth:sanctum', EnsureTenantMembership::class])->group(function (): void {
        Route::get('/v1/me', [MeController::class, 'show']);

        Route::patch('/v1/me', [MeController::class, 'update'])
            ->middleware('throttle:30,1');

        Route::post('/v1/me/avatar', [\App\Http\Controllers\Api\V1\AvatarController::class, 'store'])
            ->middleware('throttle:10,1');
        Route::delete('/v1/me/avatar', [\App\Http\Controllers\Api\V1\AvatarController::class, 'destroy'])
            ->middleware('throttle:10,1');

        /** RN request: "readline igual do Instagram" — reverse-chronological own activity. */
        Route::get('/v1/me/activity', [MeController::class, 'activity']);

        Route::patch('/v1/me/password', [MeController::class, 'updatePassword'])
            ->middleware('throttle:10,1');

        Route::get('/v1/me/privacy-consent', [PrivacyConsentController::class, 'show'])
            ->middleware('throttle:60,1');
        Route::post('/v1/me/privacy-consent', [PrivacyConsentController::class, 'store'])
            ->middleware('throttle:30,1');

        Route::get('/v1/me/data-export', [DsarController::class, 'export'])
            ->middleware('throttle:10,1');
        Route::post('/v1/me/erasure', [DsarController::class, 'erase'])
            ->middleware('throttle:5,1');

        Route::get('/v1/directory', [\App\Http\Controllers\Api\V1\DirectoryController::class, 'tenant']);
        Route::get('/v1/directory/platform', [\App\Http\Controllers\Api\V1\DirectoryController::class, 'platform'])
            ->middleware('throttle:30,1');

        Route::get('/v1/memberships', [TenantMembershipController::class, 'index']);
        Route::post('/v1/memberships', [TenantMembershipController::class, 'store'])
            ->middleware('throttle:30,1');
        Route::patch('/v1/memberships/{membership}', [TenantMembershipController::class, 'update']);
        Route::delete('/v1/memberships/{membership}', [TenantMembershipController::class, 'destroy']);

        Route::get('/v1/audit/activity', [\App\Http\Controllers\Api\V1\TenantAuditController::class, 'index'])
            ->middleware('throttle:60,1');
        Route::get('/v1/audit/activity/types', [\App\Http\Controllers\Api\V1\TenantAuditController::class, 'types'])
            ->middleware('throttle:60,1');

        Route::get('/v1/teams', [\App\Http\Controllers\Api\V1\TeamController::class, 'index']);
        Route::post('/v1/teams', [\App\Http\Controllers\Api\V1\TeamController::class, 'store'])
            ->middleware('throttle:30,1');
        Route::patch('/v1/teams/{team}', [\App\Http\Controllers\Api\V1\TeamController::class, 'update']);
        Route::delete('/v1/teams/{team}', [\App\Http\Controllers\Api\V1\TeamController::class, 'destroy']);

        Route::get('/v1/approver-groups', [\App\Http\Controllers\Api\V1\ApproverGroupController::class, 'index']);
        Route::post('/v1/approver-groups', [\App\Http\Controllers\Api\V1\ApproverGroupController::class, 'store'])
            ->middleware('throttle:30,1');
        Route::patch('/v1/approver-groups/{group}', [\App\Http\Controllers\Api\V1\ApproverGroupController::class, 'update']);
        Route::delete('/v1/approver-groups/{group}', [\App\Http\Controllers\Api\V1\ApproverGroupController::class, 'destroy']);

        Route::get('/v1/sectors', [\App\Http\Controllers\Api\V1\SectorController::class, 'index']);
        Route::post('/v1/sectors', [\App\Http\Controllers\Api\V1\SectorController::class, 'store'])
            ->middleware('throttle:30,1');
        Route::patch('/v1/sectors/{sector}', [\App\Http\Controllers\Api\V1\SectorController::class, 'update']);
        Route::delete('/v1/sectors/{sector}', [\App\Http\Controllers\Api\V1\SectorController::class, 'destroy']);

        Route::get('/v1/permission-profiles', [\App\Http\Controllers\Api\V1\PermissionProfileController::class, 'index']);
        Route::get('/v1/permission-profiles/platform', [\App\Http\Controllers\Api\V1\PermissionProfileController::class, 'platform']);
        Route::get('/v1/permission-profiles/capabilities', [\App\Http\Controllers\Api\V1\PermissionProfileController::class, 'capabilities']);
        Route::post('/v1/permission-profiles', [\App\Http\Controllers\Api\V1\PermissionProfileController::class, 'store'])
            ->middleware('throttle:30,1');
        Route::patch('/v1/permission-profiles/{profile}', [\App\Http\Controllers\Api\V1\PermissionProfileController::class, 'update']);
        Route::delete('/v1/permission-profiles/{profile}', [\App\Http\Controllers\Api\V1\PermissionProfileController::class, 'destroy']);

        Route::get('/v1/tenants', [\App\Http\Controllers\Api\V1\TenantController::class, 'index']);
        Route::post('/v1/tenants', [\App\Http\Controllers\Api\V1\TenantController::class, 'store'])
            ->middleware('throttle:30,1');
        Route::patch('/v1/tenants/{tenant}', [\App\Http\Controllers\Api\V1\TenantController::class, 'update']);
        Route::delete('/v1/tenants/{tenant}', [\App\Http\Controllers\Api\V1\TenantController::class, 'destroy']);
    });
});
