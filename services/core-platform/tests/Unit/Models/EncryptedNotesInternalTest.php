<?php

declare(strict_types=1);

namespace Tests\Unit\Models;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

final class EncryptedNotesInternalTest extends TestCase
{
    use RefreshDatabase;

    public function test_notes_internal_is_encrypted_at_rest(): void
    {
        $plain = 'operator-secret-note-42';

        $user = User::factory()->create([
            'notes_internal' => $plain,
        ]);

        $raw = DB::table('users')->where('id', $user->id)->value('notes_internal');

        $this->assertIsString($raw);
        $this->assertNotSame($plain, $raw);
        $this->assertStringNotContainsString($plain, (string) $raw);
        $this->assertSame($plain, $user->fresh()->notes_internal);
    }
}
