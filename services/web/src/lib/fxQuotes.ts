/** Lab + live FX quotes for footer (ADR-NX-018 / ADR-NX-030). Money int + decimals — ADR-NX-001. */

import {
  CURRENCY_SYMBOLS,
  type CurrencyCode,
} from "./prefs";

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
export const MONEY_DECIMALS = 2;
/** Lab/API amounts that omit currency are treated as BRL (canonical store). */
export const CANONICAL_STORE_CURRENCY: CurrencyCode = "BRL";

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

/** Footer FX: always BRL quote as `R$x,xx` (2 dp). */
export function formatFxRate(quote: FxQuote, locale: string): string {
  const scale = 10 ** quote.decimals;
  const cents = Math.round((quote.rate_minor * 100) / scale);
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  const grouped = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
  }).format(whole);
  const sep = locale.startsWith("en") ? "." : ",";
  return `${negative ? "-" : ""}${CURRENCY_SYMBOLS.BRL}${grouped}${sep}${frac}`;
}

/** Footer clock: only `hh:mm` (24h). */
export function formatFxAsOfClock(iso: string, locale: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

/** Conversion notice stamp: `dd/mm/yyyy às hh:mm` (locale-aware date). */
export function formatFxAsOfStamp(iso: string, locale: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const date = new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
  const time = formatFxAsOfClock(iso, locale);
  if (locale.startsWith("en")) return `${date} at ${time}`;
  if (locale.startsWith("es")) return `${date} a las ${time}`;
  return `${date} às ${time}`;
}

function rateBrlPer(code: CurrencyCode, quotes: FxQuote[]): number | null {
  if (code === "BRL") return 10 ** FX_DECIMALS; // 1.0000
  const pair = code === "USD" ? "USD/BRL" : "EUR/BRL";
  const q = quotes.find((row) => row.pair === pair);
  if (!q || q.rate_minor <= 0) return null;
  return q.rate_minor;
}

/**
 * Convert money minor units via BRL anchor rates (integer-safe rounding).
 * Big-O: O(1). Returns null if rate missing.
 */
export function convertMoneyMinor(
  amountMinor: number,
  from: CurrencyCode,
  to: CurrencyCode,
  quotes: FxQuote[],
): number | null {
  if (!Number.isSafeInteger(amountMinor)) return null;
  if (from === to) return amountMinor;
  const fromRate = rateBrlPer(from, quotes);
  const toRate = rateBrlPer(to, quotes);
  if (fromRate == null || toRate == null) return null;
  // amount_brl_minor = amount_from * fromRate / SCALE
  // amount_to_minor = amount_brl * SCALE / toRate
  // → amount_to = amount_from * fromRate / toRate
  const SCALE = 10 ** FX_DECIMALS;
  const brlScaled = amountMinor * fromRate;
  const converted = Math.round(brlScaled / toRate);
  if (!Number.isSafeInteger(converted)) return null;
  // Sanity: when going through BRL identity scales cancel;
  // unused SCALE retained for documentation of rate units.
  void SCALE;
  return converted;
}

export function latestFxAsOf(quotes: FxQuote[]): string | null {
  let best: string | null = null;
  let bestTs = 0;
  for (const q of quotes) {
    const ts = Date.parse(q.as_of);
    if (!Number.isNaN(ts) && ts >= bestTs) {
      bestTs = ts;
      best = q.as_of;
    }
  }
  return best;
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
