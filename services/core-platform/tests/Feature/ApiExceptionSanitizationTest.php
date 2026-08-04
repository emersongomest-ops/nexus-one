<?php

declare(strict_types=1);

namespace Tests\Feature;

use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Route;
use PDOException;
use RuntimeException;
use Tests\TestCase;

/** LIVE4-04 — API JSON must not leak SQL / Host / Database from unhandled exceptions. */
final class ApiExceptionSanitizationTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->registerTestRoutes();
    }

    private function registerTestRoutes(): void
    {
        Route::middleware('api')->get('/api/v1/__test/query-exception', static function (): never {
            throw new QueryException(
                'mysql',
                'select * from users where id = ?',
                [1],
                new PDOException(
                    'SQLSTATE[HY000] [2002] Connection refused (Connection: mysql, Host: secret.db.internal, Port: 3306, Database: nexus_secret, SQL: select 1)'
                ),
            );
        });

        Route::middleware('api')->get('/api/v1/__test/unexpected', static function (): never {
            throw new RuntimeException('Secret internal failure Host: leak Database: leak');
        });

        Route::middleware('api')->post('/api/v1/__test/validation', static function (): void {
            request()->validate(['email' => 'required|email']);
        });
    }

    public function test_query_exception_does_not_leak_infrastructure_details(): void
    {
        config(['app.debug' => true]);

        $response = $this->getJson('/api/v1/__test/query-exception');

        $body = (string) $response->getContent();
        $this->assertStringNotContainsString('Host:', $body);
        $this->assertStringNotContainsString('Database:', $body);
        $this->assertStringNotContainsString('secret.db.internal', $body);
        $this->assertStringNotContainsString('nexus_secret', $body);

        $response
            ->assertStatus(503)
            ->assertJsonStructure(['message', 'error'])
            ->assertJsonPath('error', 'DATABASE_ERROR');
    }

    public function test_unexpected_exception_returns_generic_json_without_debug_leak(): void
    {
        config(['app.debug' => true]);

        $response = $this->getJson('/api/v1/__test/unexpected');

        $body = (string) $response->getContent();
        $this->assertStringNotContainsString('Secret internal failure', $body);
        $this->assertStringNotContainsString('Host:', $body);
        $this->assertStringNotContainsString('Database:', $body);

        $response
            ->assertStatus(500)
            ->assertJsonPath('error', 'INTERNAL_ERROR')
            ->assertJsonPath('message', 'An unexpected error occurred.');
    }

    public function test_validation_exception_keeps_intentional_messages(): void
    {
        config(['app.debug' => true]);

        $this->postJson('/api/v1/__test/validation', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }
}
