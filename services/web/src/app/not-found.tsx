"use client";

import Link from "next/link";
import { BrandMesh } from "@/components/BrandMesh";
import { PrefsControls } from "@/components/PrefsControls";
import { usePrefs } from "@/components/PrefsProvider";

/** UX-01 — branded 404 aligned with login shell. */
export default function NotFound() {
  const { t } = usePrefs();

  return (
    <main className="nx-login" data-testid="not-found-page">
      <aside className="nx-brand-plane nx-fade" aria-label="Nexus One">
        <div className="nx-brand-plane__noise" />
        <div className="nx-brand-plane__glow" />
        <BrandMesh />
        <div className="nx-brand-inner">
          <div className="nx-wordmark nx-rise">
            <p className="nx-wordmark__name">
              Nexus <span>One</span>
            </p>
            <p className="nx-wordmark__kicker">{t.notFoundKicker}</p>
          </div>
        </div>
      </aside>
      <section className="nx-auth-pane nx-fade">
        <div className="nx-auth-block nx-rise">
          <PrefsControls />
          <p className="nx-kicker">404</p>
          <h1>{t.notFoundTitle}</h1>
          <p className="nx-lede">{t.notFoundLede}</p>
          <div className="nx-btn-row">
            <Link className="nx-btn nx-btn-primary" href="/" data-testid="not-found-home">
              {t.notFoundHome}
            </Link>
            <Link className="nx-btn nx-btn-ghost" href="/workspace" data-testid="not-found-workspace">
              {t.notFoundWorkspace}
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
