"use client";

import { useEffect, type ReactNode } from "react";

type NxModalProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  testId?: string;
};

export function NxModal({
  open,
  title,
  onClose,
  children,
  testId,
}: NxModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="nx-modal"
      role="presentation"
      data-testid={testId}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="nx-modal__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="nx-modal-title"
      >
        <header className="nx-modal__head">
          <h2 id="nx-modal-title">{title}</h2>
          <button
            type="button"
            className="nx-btn nx-btn-ghost"
            aria-label="Close"
            data-testid="modal-close"
            onClick={onClose}
          >
            ×
          </button>
        </header>
        <div className="nx-modal__body">{children}</div>
      </div>
    </div>
  );
}
