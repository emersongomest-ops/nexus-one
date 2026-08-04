<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * RN request: avatar upload in the account dropdown, with a real preview — not just initials.
 * Stored on the public disk (standard Laravel `storage:link`), never in the same table row as
 * encrypted PII, and the old file is removed on replace/clear so orphans don't accumulate.
 */
final class AvatarController extends Controller
{
    private const MAX_BYTES = 2 * 1024 * 1024; // 2MB
    private const ALLOWED_MIME = ['image/png', 'image/jpeg', 'image/webp'];

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_if($user === null, 401);

        $request->validate([
            'avatar' => ['required', 'file', 'mimes:png,jpg,jpeg,webp', 'max:2048'],
        ]);

        /** @var \Illuminate\Http\UploadedFile $file */
        $file = $request->file('avatar');
        if (! in_array($file->getMimeType(), self::ALLOWED_MIME, true) || $file->getSize() > self::MAX_BYTES) {
            return response()->json([
                'message' => 'Avatar must be PNG/JPEG/WEBP, max 2MB.',
                'error' => 'VALIDATION_ERROR',
            ], 422);
        }

        $previous = $user->avatar_path;
        $path = $file->storeAs('avatars', $user->id.'-'.Str::random(8).'.'.$file->extension(), 'public');

        $user->forceFill(['avatar_path' => $path])->save();

        if ($previous) {
            Storage::disk('public')->delete($previous);
        }

        return response()->json([
            'avatar_url' => Storage::disk('public')->url($path),
        ]);
    }

    public function destroy(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_if($user === null, 401);

        if ($user->avatar_path) {
            Storage::disk('public')->delete($user->avatar_path);
            $user->forceFill(['avatar_path' => null])->save();
        }

        return response()->json(['avatar_url' => null]);
    }
}
