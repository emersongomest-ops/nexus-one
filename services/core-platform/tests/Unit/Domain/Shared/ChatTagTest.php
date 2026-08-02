<?php

declare(strict_types=1);

namespace Tests\Unit\Domain\Shared;

use App\Domain\Shared\ChatTag;
use PHPUnit\Framework\TestCase;

final class ChatTagTest extends TestCase
{
    public function test_sanitize_keeps_allowlisted_unique_lowercased(): void
    {
        $this->assertSame(
            ['support', 'ops'],
            ChatTag::sanitize(['Support', 'ops', 'support', 'hacker', '', 12]),
        );
    }

    public function test_sanitize_null_or_empty_returns_empty(): void
    {
        $this->assertSame([], ChatTag::sanitize(null));
        $this->assertSame([], ChatTag::sanitize([]));
    }

    public function test_is_allowed(): void
    {
        $this->assertTrue(ChatTag::isAllowed('VIP'));
        $this->assertFalse(ChatTag::isAllowed('random'));
    }
}
