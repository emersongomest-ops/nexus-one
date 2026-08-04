"use client";

import { useCallback, useEffect, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { CurrencyConversionHint } from "@/components/CurrencyConversionHint";
import {
  ApiError,
  canManageTenant,
  fetchBillingPlans,
  fetchBillingSubscription,
  subscribeToPlan,
  type BillingPlan,
  type BillingSubscription,
} from "@/lib/api";
import { userFacingApiMessage } from "@/lib/userFacingError";

export function BillingPanel() {
  const { t, money } = usePrefs();
  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [sub, setSub] = useState<BillingSubscription | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const manage = canManageTenant();

  const reload = useCallback(async () => {
    try {
      const [planList, subscription] = await Promise.all([
        fetchBillingPlans(),
        fetchBillingSubscription(),
      ]);
      setPlans(planList);
      setSub(subscription);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? userFacingApiMessage(err, t) : t.billingLoadFail);
    }
  }, [t]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return (
    <section data-testid="billing-panel">
      <div className="nx-dash-head">
        <div>
          <p className="nx-dash-badge">{t.navBilling}</p>
          <h1>{t.billingTitle}</h1>
          <p className="nx-lede">{t.billingLede}</p>
        </div>
      </div>
      {error ? (
        <p className="nx-error" role="alert">
          {error}
        </p>
      ) : null}
      <CurrencyConversionHint />
      <div className="nx-billing-current" data-testid="billing-current">
        <h2>{t.billingCurrent}</h2>
        {sub ? (
          <p>
            {sub.plan?.name ?? sub.plan_id ?? sub.id} · {sub.status}
          </p>
        ) : (
          <p className="nx-lede">{t.billingNone}</p>
        )}
      </div>
      <h2 className="nx-table-toolbar__title">{t.billingPlans}</h2>
      <ul className="nx-billing-plans" data-testid="billing-plans">
        {plans.map((plan) => (
          <li
            key={plan.id}
            className="nx-billing-plan"
            data-testid={`billing-plan-${plan.code}`}
          >
            <div>
              <strong>{plan.name}</strong>
              <span className="nx-mute">
                {" "}
                · {money(plan.price_minor, plan.currency)} / {plan.interval}
              </span>
              {typeof plan.max_seats === "number" ? (
                <p className="nx-mute" data-testid={`billing-plan-seats-${plan.code}`}>
                  {t.billingSeats}: {plan.max_seats}
                </p>
              ) : null}
              {plan.features && Object.keys(plan.features).length > 0 ? (
                <p className="nx-mute" data-testid={`billing-plan-features-${plan.code}`}>
                  {t.billingFeatures}:{" "}
                  {Object.entries(plan.features)
                    .filter(([, v]) => v === true)
                    .map(([k]) => k)
                    .join(", ") || "—"}
                </p>
              ) : null}
            </div>
            {manage ? (
              <button
                type="button"
                className="nx-btn nx-btn-primary"
                disabled={
                  pending === plan.id ||
                  sub?.plan?.id === plan.id ||
                  sub?.plan_id === plan.id
                }
                data-testid={`billing-subscribe-${plan.code}`}
                onClick={() => {
                  setPending(plan.id);
                  void subscribeToPlan(plan.id)
                    .then(reload)
                    .catch((err: unknown) =>
                      setError(
                        err instanceof ApiError
                          ? userFacingApiMessage(err, t)
                          : t.billingLoadFail,
                      ),
                    )
                    .finally(() => setPending(null));
                }}
              >
                {t.billingSubscribe}
              </button>
            ) : (
              <span className="nx-mute">{t.billingForbidden}</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
