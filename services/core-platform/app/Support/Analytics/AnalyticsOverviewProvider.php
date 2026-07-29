<?php

declare(strict_types=1);

namespace App\Support\Analytics;

/**
 * Contract for tenant analytics overview payloads consumed by the web dashboard.
 * Implementations must keep the JSON shape stable (RNF-NX-002: front has no RN).
 */
interface AnalyticsOverviewProvider
{
    /**
     * @return array{
     *   source: string,
     *   period_days: int,
     *   kpis: array{revenue_minor: int, accounts: int, nps: int, churn_risk: int, touches: int},
     *   weeks: list<array{label: string, revenue_minor: int, touches: int}>,
     *   accounts: list<array{id: string, name: string, segment: string, channel: string, mrr_minor: int, health: string, owner: string, touches: int}>
     * }
     */
    public function overview(int $periodDays): array;
}
