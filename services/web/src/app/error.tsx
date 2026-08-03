"use client";

import { useEffect } from "react";
import Link from "next/link";
import { BrandMesh } from "@/components/BrandMesh";
import { PrefsControls } from "@/components/PrefsControls";
import { usePrefs } from "@/components/PrefsProvider";

/** UX-01 — branded error boundary for App Router segments. */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = usePrefs();

  useEffect(() => {
    console.error("[nexus-one web]", error.digest ?? error.message);
  }, [error]);

  return (
    <main className="nx-login" data-testid="error-page">
      <aside className="nx-brand-plane nx-fade" aria-label="Nexus One">
        <div className="nx-brand-plane__noise" />
        <div className="nx-brand-plane__glow" />
        <BrandMesh />
        <div className="nx-brand-inner">
          <div className="nx-wordmark nx-rise">
            <p className="nx-wordmark__name">
              Nexus <span>One</span>
            </p>
            <p className="nx-wordmark__kicker">{t.pageErrorKicker}</p>
          </div>
        </div>
      </aside>
      <section className="nx-auth-pane nx-fade">
        <div className="nx-auth-block nx-rise">
          <PrefsControls />
          <p className="nx-kicker">{t.pageErrorBadge}</p>
          <h1>{t.pageErrorTitle}</h1>
          <p className="nx-lede">{t.pageErrorLede}</p>
          {error.digest ? (
            <p className="nx-lede nx-lede--soft" data-testid="error-digest">
              {t.pageErrorDigest.replace("{digest}", error.digest)}
            </p>
          ) : null}
          <div className="nx-btn-row">
            <button
              type="button"
              className="nx-btn nx-btn-primary"
              data-testid="error-retry"
              onClick={() => reset()}
            >
              {t.pageErrorRetry}
            </button>
            <Link className="nx-btn nx-btn-ghost" href="/" data-testid="error-home">
              {t.notFoundHome}
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
