<?php

declare(strict_types=1);

namespace Tests\Feature;

use Tests\TestCase;

final class CorsPreflightTest extends TestCase
{
    public function test_preflight_allows_local_next_dev_origin(): void
    {
        $response = $this->options('/api/v1/auth/token', [
            'HTTP_ORIGIN' => 'http://localhost:3000',
            'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'POST',
            'HTTP_ACCESS_CONTROL_REQUEST_HEADERS' => 'content-type,accept',
        ]);

        $response->assertOk();
        $response->assertHeader('Access-Control-Allow-Origin', 'http://localhost:3000');
    }

    public function test_preflight_rejects_unknown_origin(): void
    {
        $response = $this->options('/api/v1/auth/token', [
            'HTTP_ORIGIN' => 'https://evil.example',
            'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'POST',
        ]);

        $acao = $response->headers->get('Access-Control-Allow-Origin');
        $this->assertNotSame('https://evil.example', $acao);
        $this->assertNotSame('*', $acao);
    }
}
