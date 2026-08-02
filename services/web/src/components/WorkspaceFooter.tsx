"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LegalDocModal, type LegalDocKind } from "@/components/LegalDocModal";
import { usePrefs } from "@/components/PrefsProvider";
import {
  formatFxRate,
  LAB_FX_QUOTES,
  type FxQuote,
  type FxQuotesPayload,
} from "@/lib/fxQuotes";

function parseLegal(raw: string | null): LegalDocKind | null {
  if (raw === "privacy" || raw === "terms") return raw;
  return null;
}

const FX_POLL_MS = 5 * 60_000;

export function WorkspaceFooter({
  roomStatus,
  roomOk,
}: {
  roomStatus?: string;
  roomOk?: boolean;
}) {
  const { t, locale } = usePrefs();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [doc, setDoc] = useState<LegalDocKind | null>(null);
  const [quotes, setQuotes] = useState<FxQuote[]>(LAB_FX_QUOTES);
  const [fxSource, setFxSource] = useState<"lab" | "live">("lab");

  useEffect(() => {
    setDoc(parseLegal(searchParams.get("legal")));
  }, [searchParams]);

  const loadFx = useCallback(async () => {
    try {
      const res = await fetch("/api/fx/quotes", { cache: "no-store" });
      if (!res.ok) return;
      const body = (await res.json()) as FxQuotesPayload;
      if (Array.isArray(body.quotes) && body.quotes.length > 0) {
        setQuotes(body.quotes);
        setFxSource(body.source === "live" ? "live" : "lab");
      }
    } catch {
      /* keep last / lab */
    }
  }, []);

  useEffect(() => {
    void loadFx();
    const timer = window.setInterval(() => void loadFx(), FX_POLL_MS);
    return () => window.clearInterval(timer);
  }, [loadFx]);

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
  const asOf = quotes[0]?.as_of
    ? new Date(quotes[0].as_of).toLocaleString(locale)
    : "";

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
        <div
          className="nx-footer__quotes"
          data-testid="footer-fx-quotes"
          data-source={fxSource}
          aria-label={t.footerFxLabel}
        >
          <span className="nx-footer__quotes-lab">
            {fxSource === "live" ? t.footerFxLive : t.footerFxLab}
          </span>
          {quotes.map((q) => (
            <span key={q.pair} className="nx-footer__quote" data-pair={q.pair}>
              <strong>{q.pair}</strong> {formatFxRate(q, locale)}
            </span>
          ))}
          {asOf ? (
            <span className="nx-footer__quotes-asof">
              {t.footerFxAsOf.replace("{when}", asOf)}
            </span>
          ) : null}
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
