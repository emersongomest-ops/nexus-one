/**
 * Tenant-scoped demo catalogs (mirrors analytics service).
 * Used by Next BFF so Demo ≠ Partner without waiting for image rebuild.
 */

export type CatalogAccount = {
  id: string;
  name: string;
  segment: "enterprise" | "smb";
  channel: "direct" | "partner";
  mrr_minor: number;
  health: "healthy" | "watch" | "risk";
  owner: string;
  touches: number;
};

type Week = { label: string; revenue_minor: number; touches: number };

const DEMO_ACCOUNTS: CatalogAccount[] = [
  { id: "ac_01", name: "Aurora Retail", segment: "enterprise", channel: "direct", mrr_minor: 4280000, health: "healthy", owner: "Ana R.", touches: 14 },
  { id: "ac_02", name: "Campo Verde Coop", segment: "smb", channel: "partner", mrr_minor: 890000, health: "watch", owner: "Luis M.", touches: 6 },
  { id: "ac_03", name: "NorteLog", segment: "enterprise", channel: "partner", mrr_minor: 6120000, health: "healthy", owner: "Ana R.", touches: 11 },
  { id: "ac_04", name: "Studio Pixel", segment: "smb", channel: "direct", mrr_minor: 420000, health: "risk", owner: "Carla P.", touches: 3 },
  { id: "ac_05", name: "Helix Saúde", segment: "enterprise", channel: "direct", mrr_minor: 9750000, health: "healthy", owner: "Diego S.", touches: 19 },
  { id: "ac_06", name: "Mercado Livreiro", segment: "smb", channel: "direct", mrr_minor: 610000, health: "watch", owner: "Carla P.", touches: 8 },
  { id: "ac_07", name: "Atlas Energy", segment: "enterprise", channel: "partner", mrr_minor: 13400000, health: "watch", owner: "Diego S.", touches: 9 },
  { id: "ac_08", name: "Oficina 9", segment: "smb", channel: "partner", mrr_minor: 310000, health: "risk", owner: "Luis M.", touches: 2 },
];

const PARTNER_ACCOUNTS: CatalogAccount[] = [
  { id: "ap_01", name: "Canal Sul Distrib.", segment: "enterprise", channel: "partner", mrr_minor: 2850000, health: "healthy", owner: "Beatriz K.", touches: 9 },
  { id: "ap_02", name: "Loja Parceira 12", segment: "smb", channel: "partner", mrr_minor: 540000, health: "watch", owner: "Rafael T.", touches: 4 },
  { id: "ap_03", name: "Omega Fleet", segment: "enterprise", channel: "partner", mrr_minor: 8190000, health: "healthy", owner: "Beatriz K.", touches: 16 },
  { id: "ap_04", name: "Boutique Norte", segment: "smb", channel: "direct", mrr_minor: 280000, health: "risk", owner: "Rafael T.", touches: 2 },
  { id: "ap_05", name: "Vista CRM Co", segment: "enterprise", channel: "partner", mrr_minor: 4520000, health: "watch", owner: "Sofia L.", touches: 7 },
];

const DEMO_WEEKS: Week[] = [
  { label: "W1", revenue_minor: 2100000, touches: 42 },
  { label: "W2", revenue_minor: 2450000, touches: 51 },
  { label: "W3", revenue_minor: 1980000, touches: 38 },
  { label: "W4", revenue_minor: 2780000, touches: 57 },
  { label: "W5", revenue_minor: 3010000, touches: 61 },
  { label: "W6", revenue_minor: 2660000, touches: 49 },
  { label: "W7", revenue_minor: 3240000, touches: 68 },
  { label: "W8", revenue_minor: 2890000, touches: 55 },
  { label: "W9", revenue_minor: 3410000, touches: 72 },
  { label: "W10", revenue_minor: 3120000, touches: 64 },
  { label: "W11", revenue_minor: 3560000, touches: 70 },
  { label: "W12", revenue_minor: 3720000, touches: 76 },
];

const PARTNER_WEEKS: Week[] = [
  { label: "W1", revenue_minor: 980000, touches: 22 },
  { label: "W2", revenue_minor: 1120000, touches: 28 },
  { label: "W3", revenue_minor: 1050000, touches: 24 },
  { label: "W4", revenue_minor: 1340000, touches: 31 },
  { label: "W5", revenue_minor: 1410000, touches: 33 },
  { label: "W6", revenue_minor: 1280000, touches: 29 },
  { label: "W7", revenue_minor: 1560000, touches: 36 },
  { label: "W8", revenue_minor: 1490000, touches: 34 },
  { label: "W9", revenue_minor: 1620000, touches: 38 },
  { label: "W10", revenue_minor: 1710000, touches: 41 },
  { label: "W11", revenue_minor: 1680000, touches: 39 },
  { label: "W12", revenue_minor: 1840000, touches: 44 },
];

export function buildTenantOverview(
  periodDays: number,
  slug?: string | null,
): {
  source: string;
  catalog: string;
  period_days: number;
  kpis: {
    revenue_minor: number;
    accounts: number;
    nps: number;
    churn_risk: number;
    touches: number;
  };
  weeks: Week[];
  accounts: CatalogAccount[];
} {
  const period = periodDays === 7 || periodDays === 90 ? periodDays : 30;
  const partner = (slug ?? "").toLowerCase() === "nexus-partner";
  const accounts = partner ? PARTNER_ACCOUNTS : DEMO_ACCOUNTS;
  const allWeeks = partner ? PARTNER_WEEKS : DEMO_WEEKS;
  const slice = period === 7 ? 1 : period === 90 ? 12 : 4;
  const weeks = allWeeks.slice(-slice);
  const revenue = weeks.reduce((s, w) => s + w.revenue_minor, 0);
  const touches = weeks.reduce((s, w) => s + w.touches, 0);
  return {
    source: partner ? "demo_catalog_partner" : "demo_catalog_demo",
    catalog: partner ? "nexus-partner" : "nexus-demo",
    period_days: period,
    kpis: {
      revenue_minor: revenue,
      accounts: accounts.length,
      nps: partner ? 44 : 52,
      churn_risk: accounts.filter((a) => a.health === "risk").length,
      touches,
    },
    weeks,
    accounts,
  };
}
