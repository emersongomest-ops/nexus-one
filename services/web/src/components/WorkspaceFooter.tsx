"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LegalDocModal, type LegalDocKind } from "@/components/LegalDocModal";
import { usePrefs } from "@/components/PrefsProvider";

function parseLegal(raw: string | null): LegalDocKind | null {
  if (raw === "privacy" || raw === "terms") return raw;
  return null;
}

export function WorkspaceFooter({
  roomStatus,
  roomOk,
}: {
  roomStatus?: string;
  roomOk?: boolean;
}) {
  const { t } = usePrefs();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [doc, setDoc] = useState<LegalDocKind | null>(null);

  useEffect(() => {
    setDoc(parseLegal(searchParams.get("legal")));
  }, [searchParams]);

  const closeDoc = useCallback(() => {
    setDoc(null);
    if (searchParams.get("legal")) {
      const next = new URLSearchParams(searchParams.toString());
      next.delete("legal");
      const q = next.toString();
      router.replace(q ? `${pathname}?${q}` : pathname || "/workspace", {
        scroll: false,
      });
    }
  }, [pathname, router, searchParams]);

  function openDoc(kind: LegalDocKind) {
    setDoc(kind);
    const next = new URLSearchParams(searchParams.toString());
    next.set("legal", kind);
    router.replace(`${pathname || "/workspace"}?${next.toString()}`, {
      scroll: false,
    });
  }

  const year = new Date().getFullYear();

  return (
    <>
      <footer className="nx-footer">
        <div className="nx-footer__brand">
          <span className="nx-footer__mark" aria-hidden />
          <span>Nexus One</span>
          <span className="nx-footer__copy">
            © {year} · {t.footerTagline}
          </span>
        </div>
        <nav className="nx-footer__nav" aria-label={t.footerNavLabel}>
          <button
            type="button"
            className="nx-text-link"
            onClick={() => openDoc("privacy")}
          >
            {t.privacyLink}
          </button>
          <button
            type="button"
            className="nx-text-link"
            onClick={() => openDoc("terms")}
          >
            {t.termsLink}
          </button>
        </nav>
        {roomStatus ? (
          <p className="nx-footer__room" data-ok={roomOk ? "true" : "false"}>
            {roomOk ? t.roomOnline : t.roomIdle} {roomStatus}
          </p>
        ) : null}
      </footer>
      {doc ? <LegalDocModal kind={doc} onClose={closeDoc} /> : null}
    </>
  );
}
