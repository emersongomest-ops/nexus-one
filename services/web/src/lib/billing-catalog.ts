/**
 * Fallback plan catalog when Billing satélite returns empty / unreachable.
 * Live subscribe still requires real plan ULIDs from upstream.
 */

export type CatalogBillingPlan = {
  id: string;
  code: string;
  name: string;
  price_minor: number;
  currency: string;
  interval: string;
};

export const FALLBACK_BILLING_PLANS: CatalogBillingPlan[] = [
  {
    id: "01catalogstarter000000000000",
    code: "starter",
    name: "Starter",
    price_minor: 9900,
    currency: "BRL",
    interval: "monthly",
  },
  {
    id: "01catalogpro0000000000000000",
    code: "pro",
    name: "Pro",
    price_minor: 29900,
    currency: "BRL",
    interval: "monthly",
  },
];
