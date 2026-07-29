<?php

declare(strict_types=1);

namespace Tests\Feature;

use Tests\TestCase;

final class CorrelationIdMiddlewareTest extends TestCase
{
    public function test_up_echoes_incoming_correlation_id(): void
    {
        $this->withHeader('X-Correlation-Id', 'corr-core-fixed-1')
            ->get('/up')
            ->assertOk()
            ->assertHeader('X-Correlation-Id', 'corr-core-fixed-1')
            ->assertHeader('X-Service', 'core-platform');
    }

    public function test_up_generates_correlation_id_when_absent(): void
    {
        $response = $this->get('/up')->assertOk();

        $this->assertNotEmpty($response->headers->get('X-Correlation-Id'));
        $this->assertSame('core-platform', $response->headers->get('X-Service'));
    }
}
