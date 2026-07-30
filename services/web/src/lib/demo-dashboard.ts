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

export type DashboardSnapshot = {
  source: string;
  accounts: AccountRow[];
  weeks: WeekPoint[];
  kpis: {
    revenueMinor: number;
    accounts: number;
    nps: number;
    churnRisk: number;
    touches: number;
  };
  live?: {
    open_tickets: number | null;
    has_subscription: boolean | null;
  };
};

export type AnalyticsOverviewApi = {
  source: string;
  period_days: number;
  kpis: {
    revenue_minor: number;
    accounts: number;
    nps: number;
    churn_risk: number;
    touches: number;
  };
  weeks: Array<{ label: string; revenue_minor: number; touches: number }>;
  accounts: Array<{
    id: string;
    name: string;
    segment: Segment;
    channel: Channel;
    mrr_minor: number;
    health: Health;
    owner: string;
    touches: number;
  }>;
  live?: {
    open_tickets: number | null;
    has_subscription: boolean | null;
  };
};

export function mapAnalyticsOverview(api: AnalyticsOverviewApi): DashboardSnapshot {
  return {
    source: api.source,
    accounts: api.accounts.map((row) => ({
      id: row.id,
      name: row.name,
      segment: row.segment,
      channel: row.channel,
      mrrMinor: row.mrr_minor,
      health: row.health,
      owner: row.owner,
      touches: row.touches,
    })),
    weeks: api.weeks.map((w) => ({
      label: w.label,
      revenueMinor: w.revenue_minor,
      touches: w.touches,
    })),
    kpis: {
      revenueMinor: api.kpis.revenue_minor,
      accounts: api.kpis.accounts,
      nps: api.kpis.nps,
      churnRisk: api.kpis.churn_risk,
      touches: api.kpis.touches,
    },
    live: api.live,
  };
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
