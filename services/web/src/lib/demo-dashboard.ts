export type Segment = "enterprise" | "smb";
export type Channel = "direct" | "partner";
export type Health = "healthy" | "watch" | "risk";
export type Period = "7" | "30" | "90";

export type AccountRow = {
  id: string;
  name: string;
  segment: Segment;
  channel: Channel;
  mrrMinor: number;
  health: Health;
  owner: string;
  touches: number;
};

export type WeekPoint = {
  label: string;
  revenueMinor: number;
  touches: number;
};

const BASE_ACCOUNTS: AccountRow[] = [
  {
    id: "ac_01",
    name: "Aurora Retail",
    segment: "enterprise",
    channel: "direct",
    mrrMinor: 4280000,
    health: "healthy",
    owner: "Ana R.",
    touches: 14,
  },
  {
    id: "ac_02",
    name: "Campo Verde Coop",
    segment: "smb",
    channel: "partner",
    mrrMinor: 890000,
    health: "watch",
    owner: "Luis M.",
    touches: 6,
  },
  {
    id: "ac_03",
    name: "NorteLog",
    segment: "enterprise",
    channel: "partner",
    mrrMinor: 6120000,
    health: "healthy",
    owner: "Ana R.",
    touches: 11,
  },
  {
    id: "ac_04",
    name: "Studio Pixel",
    segment: "smb",
    channel: "direct",
    mrrMinor: 420000,
    health: "risk",
    owner: "Carla P.",
    touches: 3,
  },
  {
    id: "ac_05",
    name: "Helix Saúde",
    segment: "enterprise",
    channel: "direct",
    mrrMinor: 9750000,
    health: "healthy",
    owner: "Diego S.",
    touches: 19,
  },
  {
    id: "ac_06",
    name: "Mercado Livreiro",
    segment: "smb",
    channel: "direct",
    mrrMinor: 610000,
    health: "watch",
    owner: "Carla P.",
    touches: 8,
  },
  {
    id: "ac_07",
    name: "Atlas Energy",
    segment: "enterprise",
    channel: "partner",
    mrrMinor: 13400000,
    health: "watch",
    owner: "Diego S.",
    touches: 9,
  },
  {
    id: "ac_08",
    name: "Oficina 9",
    segment: "smb",
    channel: "partner",
    mrrMinor: 310000,
    health: "risk",
    owner: "Luis M.",
    touches: 2,
  },
];

const WEEKS: WeekPoint[] = [
  { label: "W1", revenueMinor: 2100000, touches: 42 },
  { label: "W2", revenueMinor: 2450000, touches: 51 },
  { label: "W3", revenueMinor: 1980000, touches: 38 },
  { label: "W4", revenueMinor: 2780000, touches: 57 },
  { label: "W5", revenueMinor: 3010000, touches: 61 },
  { label: "W6", revenueMinor: 2660000, touches: 49 },
  { label: "W7", revenueMinor: 3240000, touches: 68 },
  { label: "W8", revenueMinor: 2890000, touches: 55 },
  { label: "W9", revenueMinor: 3410000, touches: 72 },
  { label: "W10", revenueMinor: 3120000, touches: 64 },
  { label: "W11", revenueMinor: 3560000, touches: 70 },
  { label: "W12", revenueMinor: 3720000, touches: 76 },
];

function periodSlice(period: Period): number {
  if (period === "7") return 1;
  if (period === "30") return 4;
  return 12;
}

export function filterAccounts(
  rows: AccountRow[],
  opts: {
    segment: Segment | "all";
    channel: Channel | "all";
    query: string;
  },
): AccountRow[] {
  const q = opts.query.trim().toLowerCase();
  return rows.filter((row) => {
    if (opts.segment !== "all" && row.segment !== opts.segment) return false;
    if (opts.channel !== "all" && row.channel !== opts.channel) return false;
    if (!q) return true;
    return (
      row.name.toLowerCase().includes(q) ||
      row.owner.toLowerCase().includes(q)
    );
  });
}

export function dashboardSnapshot(period: Period) {
  const weeks = WEEKS.slice(-periodSlice(period));
  const accounts = BASE_ACCOUNTS;
  const revenueMinor = weeks.reduce((sum, w) => sum + w.revenueMinor, 0);
  const touches = weeks.reduce((sum, w) => sum + w.touches, 0);
  const nps = period === "7" ? 48 : period === "30" ? 52 : 55;
  const churnRisk = accounts.filter((a) => a.health === "risk").length;

  return {
    accounts,
    weeks,
    kpis: {
      revenueMinor,
      accounts: accounts.length,
      nps,
      churnRisk,
      touches,
    },
  };
}

export function accountsToCsv(
  rows: AccountRow[],
  money: (n: number) => string,
): string {
  const header = ["id", "account", "segment", "channel", "mrr", "health", "owner", "touches"];
  const lines = rows.map((r) =>
    [
      r.id,
      `"${r.name.replace(/"/g, '""')}"`,
      r.segment,
      r.channel,
      money(r.mrrMinor),
      r.health,
      `"${r.owner.replace(/"/g, '""')}"`,
      String(r.touches),
    ].join(","),
  );
  return [header.join(","), ...lines].join("\n");
}
