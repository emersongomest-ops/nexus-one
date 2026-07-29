<?php

declare(strict_types=1);

if (! function_exists('nexus_frontend_url')) {
    /**
     * Absolute frontend URL helper (PHP 8.5 day-to-day ergonomics).
     */
    function nexus_frontend_url(string $path = ''): string
    {
        $base = rtrim((string) config('nexus.frontend_url'), '/');
        $path = ltrim($path, '/');

        return $path === '' ? $base : $base.'/'.$path;
    }
}
