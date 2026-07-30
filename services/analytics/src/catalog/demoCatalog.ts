/**
 * Deterministic demo analytics until CS projections land (DOM-AN / RN-AN-*).
 * Money = integer minor units (RN-BILL-001).
 * Catalogs differ by tenant slug so Demo ≠ Partner in the UI.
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

export type CatalogKey = 'nexus-demo' | 'nexus-partner' | 'default';

const DEMO_ACCOUNTS: AccountRow[] = [
  { id: 'ac_01', name: 'Aurora Retail', segment: 'enterprise', channel: 'direct', mrr_minor: 4280000, health: 'healthy', owner: 'Ana R.', touches: 14 },
  { id: 'ac_02', name: 'Campo Verde Coop', segment: 'smb', channel: 'partner', mrr_minor: 890000, health: 'watch', owner: 'Luis M.', touches: 6 },
  { id: 'ac_03', name: 'NorteLog', segment: 'enterprise', channel: 'partner', mrr_minor: 6120000, health: 'healthy', owner: 'Ana R.', touches: 11 },
  { id: 'ac_04', name: 'Studio Pixel', segment: 'smb', channel: 'direct', mrr_minor: 420000, health: 'risk', owner: 'Carla P.', touches: 3 },
  { id: 'ac_05', name: 'Helix Saúde', segment: 'enterprise', channel: 'direct', mrr_minor: 9750000, health: 'healthy', owner: 'Diego S.', touches: 19 },
  { id: 'ac_06', name: 'Mercado Livreiro', segment: 'smb', channel: 'direct', mrr_minor: 610000, health: 'watch', owner: 'Carla P.', touches: 8 },
  { id: 'ac_07', name: 'Atlas Energy', segment: 'enterprise', channel: 'partner', mrr_minor: 13400000, health: 'watch', owner: 'Diego S.', touches: 9 },
  { id: 'ac_08', name: 'Oficina 9', segment: 'smb', channel: 'partner', mrr_minor: 310000, health: 'risk', owner: 'Luis M.', touches: 2 },
];

const PARTNER_ACCOUNTS: AccountRow[] = [
  { id: 'ap_01', name: 'Canal Sul Distrib.', segment: 'enterprise', channel: 'partner', mrr_minor: 2850000, health: 'healthy', owner: 'Beatriz K.', touches: 9 },
  { id: 'ap_02', name: 'Loja Parceira 12', segment: 'smb', channel: 'partner', mrr_minor: 540000, health: 'watch', owner: 'Rafael T.', touches: 4 },
  { id: 'ap_03', name: 'Omega Fleet', segment: 'enterprise', channel: 'partner', mrr_minor: 8190000, health: 'healthy', owner: 'Beatriz K.', touches: 16 },
  { id: 'ap_04', name: 'Boutique Norte', segment: 'smb', channel: 'direct', mrr_minor: 280000, health: 'risk', owner: 'Rafael T.', touches: 2 },
  { id: 'ap_05', name: 'Vista CRM Co', segment: 'enterprise', channel: 'partner', mrr_minor: 4520000, health: 'watch', owner: 'Sofia L.', touches: 7 },
];

const DEMO_WEEKS: WeekRow[] = [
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

const PARTNER_WEEKS: WeekRow[] = [
  { label: 'W1', revenue_minor: 980000, touches: 22 },
  { label: 'W2', revenue_minor: 1120000, touches: 28 },
  { label: 'W3', revenue_minor: 1050000, touches: 24 },
  { label: 'W4', revenue_minor: 1340000, touches: 31 },
  { label: 'W5', revenue_minor: 1410000, touches: 33 },
  { label: 'W6', revenue_minor: 1280000, touches: 29 },
  { label: 'W7', revenue_minor: 1560000, touches: 36 },
  { label: 'W8', revenue_minor: 1490000, touches: 34 },
  { label: 'W9', revenue_minor: 1620000, touches: 38 },
  { label: 'W10', revenue_minor: 1710000, touches: 41 },
  { label: 'W11', revenue_minor: 1680000, touches: 39 },
  { label: 'W12', revenue_minor: 1840000, touches: 44 },
];

export function normalizePeriod(period: number): 7 | 30 | 90 {
  if (period === 7 || period === 90) {
    return period;
  }
  return 30;
}

/** Resolve catalog from slug header or tenant id hint (demo ULIDs vary). */
export function resolveCatalogKey(input: {
  tenantSlug?: string | null;
  tenantId?: string | null;
}): CatalogKey {
  const slug = (input.tenantSlug ?? '').trim().toLowerCase();
  if (slug === 'nexus-demo' || slug === 'nexus-partner') {
    return slug;
  }
  // Stable fallback when slug absent: last hex nibble of ULID.
  const id = (input.tenantId ?? '').trim();
  if (id.length > 0) {
    const n = parseInt(id.slice(-1), 36);
    return Number.isFinite(n) && n % 2 === 0 ? 'nexus-partner' : 'nexus-demo';
  }
  return 'default';
}

function catalogFor(key: CatalogKey): { accounts: AccountRow[]; weeks: WeekRow[]; source: string } {
  if (key === 'nexus-partner') {
    return {
      accounts: PARTNER_ACCOUNTS,
      weeks: PARTNER_WEEKS,
      source: 'demo_catalog_partner',
    };
  }
  return {
    accounts: DEMO_ACCOUNTS,
    weeks: DEMO_WEEKS,
    source: key === 'nexus-demo' ? 'demo_catalog_demo' : 'demo_catalog',
  };
}

export function buildOverview(
  periodDays: number,
  catalog: { tenantSlug?: string | null; tenantId?: string | null } = {},
) {
  const period = normalizePeriod(periodDays);
  const key = resolveCatalogKey(catalog);
  const { accounts, weeks: allWeeks, source } = catalogFor(key);
  const slice = period === 7 ? 1 : period === 90 ? 12 : 4;
  const weeks = allWeeks.slice(-slice);
  const revenue = weeks.reduce((s, w) => s + w.revenue_minor, 0);
  const touches = weeks.reduce((s, w) => s + w.touches, 0);
  const churnRisk = accounts.filter((a) => a.health === 'risk').length;
  const nps =
    key === 'nexus-partner'
      ? period === 7
        ? 41
        : period === 90
          ? 47
          : 44
      : period === 7
        ? 48
        : period === 90
          ? 55
          : 52;

  return {
    source,
    catalog: key,
    period_days: period,
    kpis: {
      revenue_minor: revenue,
      accounts: accounts.length,
      nps,
      churn_risk: churnRisk,
      touches,
    },
    weeks,
    accounts,
  };
}
