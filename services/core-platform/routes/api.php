<?php

declare(strict_types=1);

use App\Http\Controllers\Api\V1\AuthTokenController;
use App\Http\Controllers\Api\V1\DsarController;
use App\Http\Controllers\Api\V1\Internal\ChatDmBroadcastController;
use App\Http\Controllers\Api\V1\Internal\SeatQuotaSyncController;
use App\Http\Controllers\Api\V1\Internal\ConversationAiBroadcastController;
use App\Http\Controllers\Api\V1\Internal\TicketSlaBroadcastController;
use App\Http\Controllers\Api\V1\PasswordResetController;
use App\Http\Controllers\Api\V1\PrivacyConsentController;
use App\Http\Controllers\Api\V1\TenantMembershipController;
use App\Http\Middleware\EnsureTenantContext;
use App\Http\Middleware\EnsureTenantMembership;
use App\Http\Middleware\VerifyInternalServiceToken;
use App\Http\Requests\Profile\ChangePasswordRequest;
use App\Http\Requests\Profile\UpdateProfileRequest;
use Illuminate\Support\Facades\Hash;
use App\Support\Tenant\TenantContext;
use Illuminate\Support\Facades\Route;

Route::post('/v1/auth/token', [AuthTokenController::class, 'store'])
    ->middleware('throttle:auth-token');

Route::post('/v1/internal/tickets/sla-breached', [TicketSlaBroadcastController::class, 'store'])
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
    Route::get('/v1/context', function () {
        return response()->json([
            'tenant_id' => TenantContext::id(),
            'service' => config('nexus.service'),
        ]);
    });

    Route::middleware(['auth:sanctum', EnsureTenantMembership::class])->group(function (): void {
        Route::get('/v1/me', function () {
            $user = request()->user();
            $tenantId = TenantContext::id();
            $memberships = app(\App\Support\Tenant\TenantMembershipService::class);
            $abac = app(\App\Support\Authz\PlatformAbac::class);
            $role = $memberships->activeRoleForUser((int) $user->id, (string) $tenantId);
            $attributes = $abac->subjectAttributes($user, (string) $tenantId);

            return response()->json([
                'tenant_id' => $tenantId,
                'user_id' => $user->id,
                'email' => $user->email,
                'name' => $user->name,
                'role' => $role ?? ($abac->isPlatformSuper($user) ? 'super' : null),
                'membership_role' => $role,
                'platform_super' => $abac->isPlatformSuper($user),
                'platform_diagnostics' => $abac->canPlatformDiagnostics($user),
                'attributes' => $attributes,
                'service' => config('nexus.service'),
            ]);
        });

        Route::patch('/v1/me', function (UpdateProfileRequest $request) {
            $user = $request->user();
            $user->forceFill([
                'name' => $request->string('name')->toString(),
            ])->save();

            $tenantId = TenantContext::id();
            $memberships = app(\App\Support\Tenant\TenantMembershipService::class);
            $abac = app(\App\Support\Authz\PlatformAbac::class);
            $role = $memberships->activeRoleForUser((int) $user->id, (string) $tenantId);
            $attributes = $abac->subjectAttributes($user, (string) $tenantId);

            return response()->json([
                'tenant_id' => $tenantId,
                'user_id' => $user->id,
                'email' => $user->email,
                'name' => $user->name,
                'role' => $role ?? ($abac->isPlatformSuper($user) ? 'super' : null),
                'membership_role' => $role,
                'platform_super' => $abac->isPlatformSuper($user),
                'platform_diagnostics' => $abac->canPlatformDiagnostics($user),
                'attributes' => $attributes,
                'service' => config('nexus.service'),
            ]);
        })->middleware('throttle:30,1');

        Route::patch('/v1/me/password', function (ChangePasswordRequest $request) {
            $user = $request->user();
            $user->forceFill([
                'password' => Hash::make($request->string('password')->toString()),
            ])->save();

            return response()->json([
                'ok' => true,
                'message' => 'Password updated.',
            ]);
        })->middleware('throttle:10,1');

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
    });
});
