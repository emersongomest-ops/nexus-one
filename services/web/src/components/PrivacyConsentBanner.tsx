"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LegalDocModal, type LegalDocKind } from "@/components/LegalDocModal";
import { usePrefs } from "@/components/PrefsProvider";

const CONSENT_KEY = "nexus.privacy_consent";

function parseLegal(raw: string | null): LegalDocKind | null {
  if (raw === "privacy" || raw === "terms") return raw;
  return null;
}

function PrivacyConsentBannerInner() {
  const { t } = usePrefs();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [visible, setVisible] = useState(false);
  const [doc, setDoc] = useState<LegalDocKind | null>(null);

  useEffect(() => {
    try {
      setVisible(!localStorage.getItem(CONSENT_KEY));
    } catch {
      setVisible(true);
    }
  }, []);

  useEffect(() => {
    setDoc(parseLegal(searchParams.get("legal")));
  }, [searchParams]);

  const closeDoc = useCallback(() => {
    setDoc(null);
    if (searchParams.get("legal")) {
      const next = new URLSearchParams(searchParams.toString());
      next.delete("legal");
      const q = next.toString();
      router.replace(q ? `${pathname}?${q}` : pathname || "/", { scroll: false });
    }
  }, [pathname, router, searchParams]);

  function openDoc(kind: LegalDocKind) {
    setDoc(kind);
    const next = new URLSearchParams(searchParams.toString());
    next.set("legal", kind);
    router.replace(`${pathname || "/"}?${next.toString()}`, { scroll: false });
  }

  function accept() {
    try {
      localStorage.setItem(CONSENT_KEY, new Date().toISOString());
    } catch {
      // ignore quota / private mode
    }
    setVisible(false);
    closeDoc();
  }

  return (
    <>
      {visible ? (
        <aside
          className="nx-privacy"
          role="region"
          aria-label={t.privacyRegion}
        >
          <p>
            {t.privacyBannerBody}{" "}
            <button
              type="button"
              className="nx-text-link nx-privacy__link"
              onClick={() => openDoc("privacy")}
            >
              {t.privacyLink}
            </button>
            {" · "}
            <button
              type="button"
              className="nx-text-link nx-privacy__link"
              onClick={() => openDoc("terms")}
            >
              {t.termsLink}
            </button>
          </p>
          <button
            type="button"
            className="nx-btn nx-btn-primary"
            onClick={accept}
          >
            {t.privacyAccept}
          </button>
        </aside>
      ) : null}

      {doc ? <LegalDocModal kind={doc} onClose={closeDoc} /> : null}
    </>
  );
}

export function PrivacyConsentBanner() {
  return (
    <Suspense fallback={null}>
      <PrivacyConsentBannerInner />
    </Suspense>
  );
}
