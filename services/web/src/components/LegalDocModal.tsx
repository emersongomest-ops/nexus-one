"use client";

import { useEffect, useId, useRef } from "react";
import { usePrefs } from "@/components/PrefsProvider";

export type LegalDocKind = "privacy" | "terms";

type LegalDocModalProps = {
  kind: LegalDocKind;
  onClose: () => void;
};

export function LegalDocModal({ kind, onClose }: LegalDocModalProps) {
  const { t } = usePrefs();
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const title = kind === "privacy" ? t.privacyTitle : t.termsTitle;
  const body = kind === "privacy" ? t.privacyBody : t.termsBody;

  useEffect(() => {
    closeRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div
      className="nx-modal nx-modal--legal"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="nx-modal__panel nx-modal__panel--legal">
        <h2 id={titleId}>{title}</h2>
        <p className="nx-lede">{body}</p>
        <div className="nx-modal__actions">
          <button
            ref={closeRef}
            type="button"
            className="nx-btn nx-btn-primary"
            onClick={onClose}
          >
            {t.legalClose}
          </button>
        </div>
      </div>
    </div>
  );
}
