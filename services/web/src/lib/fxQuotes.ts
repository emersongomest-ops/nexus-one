/** Lab + live FX quotes for footer (ADR-NX-018 / ADR-NX-030). Money int + decimals — ADR-NX-001. */

export type FxQuote = {
  pair: string;
  /** Integer rate scaled by 10^decimals (e.g. 54200 + decimals 4 → 5.4200). */
  rate_minor: number;
  decimals: number;
  as_of: string;
};

export type FxQuotesPayload = {
  source: "lab" | "live";
  quotes: FxQuote[];
};

export const LAB_FX_QUOTES: FxQuote[] = [
  {
    pair: "USD/BRL",
    rate_minor: 54200,
    decimals: 4,
    as_of: "2026-08-02T12:00:00.000Z",
  },
  {
    pair: "EUR/BRL",
    rate_minor: 59150,
    decimals: 4,
    as_of: "2026-08-02T12:00:00.000Z",
  },
];

export const FX_DECIMALS = 4;

/** Allowlisted live provider (ADR-NX-030) — never accept user-supplied URL. */
export const FX_LIVE_ALLOWLIST_HOST = "economia.awesomeapi.com.br";
export const FX_LIVE_PATH = "/json/last/USD-BRL,EUR-BRL";

/**
 * Convert decimal rate string to minor units without floating arithmetic.
 * Big-O: O(len(raw)).
 */
export function rateStringToMinor(raw: string, decimals: number = FX_DECIMALS): number {
  const cleaned = raw.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(cleaned)) {
    throw new Error("bad_rate");
  }
  const [whole, frac = ""] = cleaned.split(".");
  const padded = `${frac}${"0".repeat(decimals)}`.slice(0, decimals);
  const joined = `${whole}${padded}`.replace(/^0+(?=\d)/, "") || "0";
  if (!/^\d+$/.test(joined)) {
    throw new Error("bad_rate");
  }
  const minor = Number(joined);
  if (!Number.isSafeInteger(minor) || minor < 0) {
    throw new Error("rate_overflow");
  }
  return minor;
}

export function formatFxRate(quote: FxQuote, locale: string): string {
  const value = quote.rate_minor / 10 ** quote.decimals;
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: Math.min(4, quote.decimals),
    maximumFractionDigits: quote.decimals,
  }).format(value);
}

type AwesomeTicker = {
  code?: string;
  codein?: string;
  bid?: string;
  create_date?: string;
  timestamp?: string;
};

/** Parse AwesomeAPI last JSON → FxQuote[] (throws on shape errors). */
export function parseAwesomeApiLast(data: unknown): FxQuote[] {
  if (!data || typeof data !== "object") {
    throw new Error("bad_payload");
  }
  const root = data as Record<string, AwesomeTicker>;
  const mapping: Array<{ key: string; pair: string }> = [
    { key: "USDBRL", pair: "USD/BRL" },
    { key: "EURBRL", pair: "EUR/BRL" },
  ];
  const out: FxQuote[] = [];
  for (const { key, pair } of mapping) {
    const row = root[key];
    if (!row?.bid) {
      throw new Error(`missing_${key}`);
    }
    const asOf = row.create_date
      ? (() => {
          const d = new Date(row.create_date!.replace(" ", "T"));
          return Number.isNaN(d.getTime())
            ? new Date().toISOString()
            : d.toISOString();
        })()
      : row.timestamp
        ? new Date(Number(row.timestamp) * 1000).toISOString()
        : new Date().toISOString();
    out.push({
      pair,
      rate_minor: rateStringToMinor(row.bid, FX_DECIMALS),
      decimals: FX_DECIMALS,
      as_of: asOf,
    });
  }
  return out;
}

export async function fetchLiveFxQuotes(options?: {
  fetchImpl?: typeof fetch;
  enabled?: boolean;
}): Promise<FxQuotesPayload> {
  const enabled =
    options?.enabled ??
    (typeof process !== "undefined" &&
      (process.env.FX_LIVE_ENABLED === "1" ||
        process.env.FX_LIVE_ENABLED === "true"));
  if (!enabled) {
    return { source: "lab", quotes: LAB_FX_QUOTES };
  }

  const fetchImpl = options?.fetchImpl ?? fetch;
  const url = `https://${FX_LIVE_ALLOWLIST_HOST}${FX_LIVE_PATH}`;
  try {
    const res = await fetchImpl(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    });
    if (!res.ok) {
      return { source: "lab", quotes: LAB_FX_QUOTES };
    }
    const json: unknown = await res.json();
    const quotes = parseAwesomeApiLast(json);
    return { source: "live", quotes };
  } catch {
    return { source: "lab", quotes: LAB_FX_QUOTES };
  }
}
