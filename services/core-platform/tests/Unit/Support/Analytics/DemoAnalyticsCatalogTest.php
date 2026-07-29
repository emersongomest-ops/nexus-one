<?php

declare(strict_types=1);

namespace Tests\Unit\Support\Analytics;

use App\Support\Analytics\DemoAnalyticsCatalog;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class DemoAnalyticsCatalogTest extends TestCase
{
    #[DataProvider('periodProvider')]
    public function test_overview_slices_by_period(int $period, int $weekCount, int $nps): void
    {
        $overview = (new DemoAnalyticsCatalog)->overview($period);

        $this->assertSame('demo_catalog', $overview['source']);
        $this->assertSame($period, $overview['period_days']);
        $this->assertCount($weekCount, $overview['weeks']);
        $this->assertSame($nps, $overview['kpis']['nps']);
        $this->assertIsInt($overview['kpis']['revenue_minor']);
        $this->assertIsInt($overview['accounts'][0]['mrr_minor']);
        $this->assertSame(8, $overview['kpis']['accounts']);
    }

    /**
     * @return list<array{0: int, 1: int, 2: int}>
     */
    public static function periodProvider(): array
    {
        return [
            [7, 1, 48],
            [30, 4, 52],
            [90, 12, 55],
        ];
    }
}
