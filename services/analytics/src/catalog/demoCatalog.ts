/**
 * Deterministic demo analytics until CS projections land (DOM-AN / RN-AN-*).
 * Money = integer minor units (RN-BILL-001).
 */

export type AccountRow = {
  id: string;
  name: string;
  segment: string;
  channel: string;
  mrr_minor: number;
  health: string;
  owner: string;
  touches: number;
};

export type WeekRow = { label: string; revenue_minor: number; touches: number };

const ACCOUNTS: AccountRow[] = [
  { id: 'ac_01', name: 'Aurora Retail', segment: 'enterprise', channel: 'direct', mrr_minor: 4280000, health: 'healthy', owner: 'Ana R.', touches: 14 },
  { id: 'ac_02', name: 'Campo Verde Coop', segment: 'smb', channel: 'partner', mrr_minor: 890000, health: 'watch', owner: 'Luis M.', touches: 6 },
  { id: 'ac_03', name: 'NorteLog', segment: 'enterprise', channel: 'partner', mrr_minor: 6120000, health: 'healthy', owner: 'Ana R.', touches: 11 },
  { id: 'ac_04', name: 'Studio Pixel', segment: 'smb', channel: 'direct', mrr_minor: 420000, health: 'risk', owner: 'Carla P.', touches: 3 },
  { id: 'ac_05', name: 'Helix Saúde', segment: 'enterprise', channel: 'direct', mrr_minor: 9750000, health: 'healthy', owner: 'Diego S.', touches: 19 },
  { id: 'ac_06', name: 'Mercado Livreiro', segment: 'smb', channel: 'direct', mrr_minor: 610000, health: 'watch', owner: 'Carla P.', touches: 8 },
  { id: 'ac_07', name: 'Atlas Energy', segment: 'enterprise', channel: 'partner', mrr_minor: 13400000, health: 'watch', owner: 'Diego S.', touches: 9 },
  { id: 'ac_08', name: 'Oficina 9', segment: 'smb', channel: 'partner', mrr_minor: 310000, health: 'risk', owner: 'Luis M.', touches: 2 },
];

const WEEKS: WeekRow[] = [
  { label: 'W1', revenue_minor: 2100000, touches: 42 },
  { label: 'W2', revenue_minor: 2450000, touches: 51 },
  { label: 'W3', revenue_minor: 1980000, touches: 38 },
  { label: 'W4', revenue_minor: 2780000, touches: 57 },
  { label: 'W5', revenue_minor: 3010000, touches: 61 },
  { label: 'W6', revenue_minor: 2660000, touches: 49 },
  { label: 'W7', revenue_minor: 3240000, touches: 68 },
  { label: 'W8', revenue_minor: 2890000, touches: 55 },
  { label: 'W9', revenue_minor: 3410000, touches: 72 },
  { label: 'W10', revenue_minor: 3120000, touches: 64 },
  { label: 'W11', revenue_minor: 3560000, touches: 70 },
  { label: 'W12', revenue_minor: 3720000, touches: 76 },
];

export function normalizePeriod(period: number): 7 | 30 | 90 {
  if (period === 7 || period === 90) {
    return period;
  }
  return 30;
}

export function buildOverview(periodDays: number) {
  const period = normalizePeriod(periodDays);
  const slice = period === 7 ? 1 : period === 90 ? 12 : 4;
  const weeks = WEEKS.slice(-slice);
  const revenue = weeks.reduce((s, w) => s + w.revenue_minor, 0);
  const touches = weeks.reduce((s, w) => s + w.touches, 0);
  const churnRisk = ACCOUNTS.filter((a) => a.health === 'risk').length;
  const nps = period === 7 ? 48 : period === 90 ? 55 : 52;

  return {
    source: 'demo_catalog',
    period_days: period,
    kpis: {
      revenue_minor: revenue,
      accounts: ACCOUNTS.length,
      nps,
      churn_risk: churnRisk,
      touches,
    },
    weeks,
    accounts: ACCOUNTS,
  };
}
