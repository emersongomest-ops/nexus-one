"use client";

import Link from "next/link";
import { PrefsControls } from "@/components/PrefsControls";
import { usePrefs } from "@/components/PrefsProvider";

export default function PrivacyPage() {
  const { t } = usePrefs();
  return (
    <main className="nx-login nx-login--solo">
      <section className="nx-auth-pane">
        <div className="nx-auth-block nx-rise">
          <div className="nx-auth-toolbar">
            <PrefsControls compact />
          </div>
          <h1>{t.privacyTitle}</h1>
          <p className="nx-lede">{t.privacyBody}</p>
          <p style={{ marginTop: "1.4rem" }}>
            <Link className="nx-text-link" href="/">
              {t.forgotBack}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
