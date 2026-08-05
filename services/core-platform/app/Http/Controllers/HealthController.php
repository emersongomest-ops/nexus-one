<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\View\View;

/**
 * R7 — extraído das closures de routes/web.php.
 *
 * `php artisan route:cache` serializa TODAS as rotas registradas, web inclusive, e closure
 * não serializa. Bastavam estas duas para o cache de rotas continuar impossível mesmo depois
 * de limpar as closures de api.php.
 */
final class HealthController extends Controller
{
    public function welcome(): View
    {
        return view('welcome');
    }

    /** Health JSON leve (RNF-NX-004 / load) — o /up do Laravel continua devolvendo HTML. */
    public function health(): JsonResponse
    {
        return response()->json([
            'status' => 'ok',
            'service' => config('nexus.service', 'core-platform'),
        ]);
    }
}
