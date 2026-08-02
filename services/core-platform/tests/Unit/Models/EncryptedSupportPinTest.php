<?php

declare(strict_types=1);

namespace Tests\Unit\Models;

use App\Domain\Shared\DataClassification;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

final class EncryptedSupportPinTest extends TestCase
{
    use RefreshDatabase;

    public function test_support_pin_is_encrypted_at_rest(): void
    {
        $this->assertTrue(DataClassification::Confidential->requiresEncryptionAtRest());

        $plain = 'pin-confidential-7788';

        $user = User::factory()->create([
            'support_pin' => $plain,
        ]);

        $raw = DB::table('users')->where('id', $user->id)->value('support_pin');

        $this->assertIsString($raw);
        $this->assertNotSame($plain, $raw);
        $this->assertStringNotContainsString($plain, (string) $raw);
        $this->assertSame($plain, $user->fresh()->support_pin);
    }
}
