<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Support\Analytics\AnalyticsOverviewProvider;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class AnalyticsOverviewController extends Controller
{
    public function __construct(
        private readonly AnalyticsOverviewProvider $catalog,
    ) {}

    public function __invoke(Request $request): JsonResponse
    {
        $period = (int) $request->integer('period', 30);
        if (! in_array($period, [7, 30, 90], true)) {
            $period = 30;
        }

        return response()->json($this->catalog->overview($period));
    }
}
