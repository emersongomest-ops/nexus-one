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

    public function test_forwards_subject_email_and_name_before_anonymization(): void
    {
        config([
            'nexus.internal_token' => 'lab-token',
            'nexus.erasure.notification_url' => '',
            'nexus.erasure.ai_gateway_url' => '',
            'nexus.erasure.ticket_intelligence_url' => 'http://127.0.0.1:8003',
            'nexus.erasure.billing_url' => '',
            'nexus.erasure.customer_experience_url' => '',
            'nexus.erasure.knowledge_intelligence_url' => '',
            'nexus.erasure.analytics_url' => '',
            'nexus.erasure.workflow_engine_url' => '',
        ]);

        Http::fake([
            'http://127.0.0.1:8003/*' => Http::response(['erased' => true], 200),
        ]);

        $out = (new SatelliteErasureFanout)->fanout(7, 'corr-2', [
            'email' => 'user@example.com',
            'name' => 'Ada',
        ]);

        $this->assertSame('ok', $out['ticket_intelligence']['status']);

        Http::assertSent(function ($request): bool {
            return $request->url() === 'http://127.0.0.1:8003/api/v1/internal/erasure'
                && $request['user_id'] === '7'
                && $request['email'] === 'user@example.com'
                && $request['name'] === 'Ada';
        });
    }
}
