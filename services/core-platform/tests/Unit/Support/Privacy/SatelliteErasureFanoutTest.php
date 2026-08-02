<?php

declare(strict_types=1);

namespace Tests\Unit\Support\Privacy;

use App\Support\Privacy\SatelliteErasureFanout;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

final class SatelliteErasureFanoutTest extends TestCase
{
    public function test_skips_when_urls_empty(): void
    {
        config([
            'nexus.internal_token' => 'tok',
            'nexus.erasure.notification_url' => '',
            'nexus.erasure.ai_gateway_url' => '',
        ]);

        $out = (new SatelliteErasureFanout)->fanout(42);
        $this->assertSame('skipped', $out['notification']['status']);
        $this->assertSame('skipped', $out['ai_gateway']['status']);
    }

    public function test_posts_allowlisted_hosts_and_rejects_ssrf(): void
    {
        config([
            'nexus.internal_token' => 'lab-token',
            'nexus.erasure.notification_url' => 'http://127.0.0.1:8010',
            'nexus.erasure.ai_gateway_url' => 'http://169.254.169.254',
        ]);

        Http::fake([
            'http://127.0.0.1:8010/*' => Http::response(['erased' => true], 200),
        ]);

        $out = (new SatelliteErasureFanout)->fanout(7, 'corr-1');

        $this->assertSame('ok', $out['notification']['status']);
        $this->assertSame('error', $out['ai_gateway']['status']);
        $this->assertSame('host_not_allowlisted', $out['ai_gateway']['detail']);

        Http::assertSent(function ($request): bool {
            return $request->url() === 'http://127.0.0.1:8010/api/v1/internal/erasure'
                && $request->hasHeader('X-Nexus-Internal-Token', 'lab-token')
                && $request['user_id'] === '7';
        });
    }
}
