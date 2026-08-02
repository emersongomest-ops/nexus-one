<?php

declare(strict_types=1);

namespace Tests\Unit\Models;

use App\Domain\Shared\DataClassification;
use App\Models\PrivacyConsent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

final class EncryptedPrivacyConsentTest extends TestCase
{
    use RefreshDatabase;

    public function test_consent_ip_and_user_agent_are_encrypted_at_rest(): void
    {
        $this->assertTrue(DataClassification::Confidential->requiresEncryptionAtRest());

        $user = User::factory()->create();
        $ipPlain = '203.0.113.44';
        $uaPlain = 'NexusOne-TestAgent/1.0';

        $row = PrivacyConsent::query()->create([
            'user_id' => $user->id,
            'policy_version' => '2026-08-02',
            'purpose' => 'platform_use',
            'accepted_at' => now(),
            'ip' => $ipPlain,
            'user_agent' => $uaPlain,
        ]);

        $raw = DB::table('privacy_consents')->where('id', $row->id)->first();

        $this->assertIsString($raw->ip);
        $this->assertIsString($raw->user_agent);
        $this->assertNotSame($ipPlain, $raw->ip);
        $this->assertNotSame($uaPlain, $raw->user_agent);
        $this->assertStringNotContainsString($ipPlain, (string) $raw->ip);
        $this->assertStringNotContainsString($uaPlain, (string) $raw->user_agent);

        $fresh = $row->fresh();
        $this->assertSame($ipPlain, $fresh?->ip);
        $this->assertSame($uaPlain, $fresh?->user_agent);
    }
}
