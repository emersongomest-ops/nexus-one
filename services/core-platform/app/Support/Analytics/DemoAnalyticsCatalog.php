<?php

declare(strict_types=1);

namespace App\Support\Analytics;

/**
 * Deterministic demo analytics until CS projections land (DOM-AN).
 * Money values are integer minor units (RN-BILL-001).
 *
 * Bound as {@see AnalyticsOverviewProvider} — swap implementation without touching the web.
 */
final class DemoAnalyticsCatalog implements AnalyticsOverviewProvider
{
    /**
     * @return list<array{id: string, name: string, segment: string, channel: string, mrr_minor: int, health: string, owner: string, touches: int}>
     */
    public function accounts(): array
    {
        return [
            ['id' => 'ac_01', 'name' => 'Aurora Retail', 'segment' => 'enterprise', 'channel' => 'direct', 'mrr_minor' => 4280000, 'health' => 'healthy', 'owner' => 'Ana R.', 'touches' => 14],
            ['id' => 'ac_02', 'name' => 'Campo Verde Coop', 'segment' => 'smb', 'channel' => 'partner', 'mrr_minor' => 890000, 'health' => 'watch', 'owner' => 'Luis M.', 'touches' => 6],
            ['id' => 'ac_03', 'name' => 'NorteLog', 'segment' => 'enterprise', 'channel' => 'partner', 'mrr_minor' => 6120000, 'health' => 'healthy', 'owner' => 'Ana R.', 'touches' => 11],
            ['id' => 'ac_04', 'name' => 'Studio Pixel', 'segment' => 'smb', 'channel' => 'direct', 'mrr_minor' => 420000, 'health' => 'risk', 'owner' => 'Carla P.', 'touches' => 3],
            ['id' => 'ac_05', 'name' => 'Helix Saúde', 'segment' => 'enterprise', 'channel' => 'direct', 'mrr_minor' => 9750000, 'health' => 'healthy', 'owner' => 'Diego S.', 'touches' => 19],
            ['id' => 'ac_06', 'name' => 'Mercado Livreiro', 'segment' => 'smb', 'channel' => 'direct', 'mrr_minor' => 610000, 'health' => 'watch', 'owner' => 'Carla P.', 'touches' => 8],
            ['id' => 'ac_07', 'name' => 'Atlas Energy', 'segment' => 'enterprise', 'channel' => 'partner', 'mrr_minor' => 13400000, 'health' => 'watch', 'owner' => 'Diego S.', 'touches' => 9],
            ['id' => 'ac_08', 'name' => 'Oficina 9', 'segment' => 'smb', 'channel' => 'partner', 'mrr_minor' => 310000, 'health' => 'risk', 'owner' => 'Luis M.', 'touches' => 2],
        ];
    }

    /**
     * @return list<array{label: string, revenue_minor: int, touches: int}>
     */
    public function weeks(): array
    {
        return [
            ['label' => 'W1', 'revenue_minor' => 2100000, 'touches' => 42],
            ['label' => 'W2', 'revenue_minor' => 2450000, 'touches' => 51],
            ['label' => 'W3', 'revenue_minor' => 1980000, 'touches' => 38],
            ['label' => 'W4', 'revenue_minor' => 2780000, 'touches' => 57],
            ['label' => 'W5', 'revenue_minor' => 3010000, 'touches' => 61],
            ['label' => 'W6', 'revenue_minor' => 2660000, 'touches' => 49],
            ['label' => 'W7', 'revenue_minor' => 3240000, 'touches' => 68],
            ['label' => 'W8', 'revenue_minor' => 2890000, 'touches' => 55],
            ['label' => 'W9', 'revenue_minor' => 3410000, 'touches' => 72],
            ['label' => 'W10', 'revenue_minor' => 3120000, 'touches' => 64],
            ['label' => 'W11', 'revenue_minor' => 3560000, 'touches' => 70],
            ['label' => 'W12', 'revenue_minor' => 3720000, 'touches' => 76],
        ];
    }

    /**
     * @return array{
     *   source: string,
     *   period_days: int,
     *   kpis: array{revenue_minor: int, accounts: int, nps: int, churn_risk: int, touches: int},
     *   weeks: list<array{label: string, revenue_minor: int, touches: int}>,
     *   accounts: list<array{id: string, name: string, segment: string, channel: string, mrr_minor: int, health: string, owner: string, touches: int}>
     * }
     */
    public function overview(int $periodDays): array
    {
        $slice = match ($periodDays) {
            7 => 1,
            90 => 12,
            default => 4,
        };

        $weeks = array_slice($this->weeks(), -$slice);
        $accounts = $this->accounts();
        $revenue = array_sum(array_column($weeks, 'revenue_minor'));
        $touches = array_sum(array_column($weeks, 'touches'));
        $churnRisk = count(array_filter($accounts, fn (array $a): bool => $a['health'] === 'risk'));
        $nps = match ($periodDays) {
            7 => 48,
            90 => 55,
            default => 52,
        };

        return [
            'source' => 'demo_catalog',
            'period_days' => $periodDays,
            'kpis' => [
                'revenue_minor' => $revenue,
                'accounts' => count($accounts),
                'nps' => $nps,
                'churn_risk' => $churnRisk,
                'touches' => $touches,
            ],
            'weeks' => array_values($weeks),
            'accounts' => $accounts,
        ];
    }
}
