<?php

declare(strict_types=1);

namespace Tests\Unit\Http;

use Illuminate\Support\Facades\Route;
use Tests\TestCase;

/**
 * A9 — every Internal/*Controller must be wired in routes/api.php (or equivalent api route group).
 */
final class InternalControllerRouteCoverageTest extends TestCase
{
    private const INTERNAL_NAMESPACE = 'App\\Http\\Controllers\\Api\\V1\\Internal\\';

    public function test_every_internal_controller_is_referenced_by_at_least_one_api_route(): void
    {
        $controllers = $this->discoverInternalControllerClasses();
        $routed = $this->collectRoutedInternalControllerClasses();

        $missing = array_values(array_diff($controllers, $routed));

        $this->assertSame(
            [],
            $missing,
            'Internal controller(s) exist without a matching api route: '
            .implode(', ', $missing),
        );
    }

    /** @return list<class-string> */
    private function discoverInternalControllerClasses(): array
    {
        $pattern = app_path('Http/Controllers/Api/V1/Internal/*Controller.php');
        $files = glob($pattern) ?: [];

        $classes = [];
        foreach ($files as $file) {
            $base = basename($file, '.php');
            $class = self::INTERNAL_NAMESPACE.$base;
            if (class_exists($class)) {
                $classes[] = $class;
            }
        }

        sort($classes);

        return $classes;
    }

    /** @return list<class-string> */
    private function collectRoutedInternalControllerClasses(): array
    {
        $found = [];

        foreach (Route::getRoutes()->getRoutes() as $route) {
            $class = $this->resolveControllerClass($route);
            if ($class !== null && str_starts_with($class, self::INTERNAL_NAMESPACE)) {
                $found[] = $class;
            }
        }

        sort($found);

        return array_values(array_unique($found));
    }

    private function resolveControllerClass(object $route): ?string
    {
        if (method_exists($route, 'getControllerClass')) {
            $class = $route->getControllerClass();
            if (is_string($class) && $class !== '') {
                return $class;
            }
        }

        $action = $route->getAction('controller');
        if (is_string($action)) {
            if (str_contains($action, '@')) {
                return explode('@', $action, 2)[0];
            }

            if (str_contains($action, '::')) {
                return explode('::', $action, 2)[0];
            }

            return $action;
        }

        if (is_array($action)) {
            $class = $action[0] ?? null;
            if (is_object($class)) {
                return $class::class;
            }

            return is_string($class) ? $class : null;
        }

        return null;
    }
}
