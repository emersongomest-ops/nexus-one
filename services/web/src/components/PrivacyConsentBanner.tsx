"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePrefs } from "@/components/PrefsProvider";

const CONSENT_KEY = "nexus.privacy_consent";

export function PrivacyConsentBanner() {
  const { t } = usePrefs();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      setVisible(!localStorage.getItem(CONSENT_KEY));
    } catch {
      setVisible(true);
    }
  }, []);

  function accept() {
    try {
      localStorage.setItem(CONSENT_KEY, new Date().toISOString());
    } catch {
      // ignore quota / private mode
    }
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <aside
      className="nx-privacy"
      role="region"
      aria-label={t.privacyRegion}
    >
      <p>
        {t.privacyBannerBody}{" "}
        <Link href="/privacy">{t.privacyLink}</Link>
        {" · "}
        <Link href="/terms">{t.termsLink}</Link>
      </p>
      <button type="button" className="nx-btn nx-btn-primary" onClick={accept}>
        {t.privacyAccept}
      </button>
    </aside>
  );
}
