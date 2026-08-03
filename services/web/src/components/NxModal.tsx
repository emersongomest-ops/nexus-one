"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

type NxModalProps = {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  /** Centered dialog (default) or right-edge drawer. */
  variant?: "modal" | "drawer";
  testId?: string;
};

export function NxModal({
  open,
  title,
  description,
  onClose,
  children,
  size = "md",
  variant = "modal",
  testId,
}: NxModalProps) {
  const titleId = useId();
  const descId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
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

  const isDrawer = variant === "drawer";

  return (
    <div
      className={[
        "nx-modal",
        "nx-modal--workspace",
        isDrawer ? "nx-modal--drawer" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      role="presentation"
      data-testid={testId}
      data-variant={variant}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={[
          "nx-modal__panel",
          `nx-modal__panel--${size}`,
          "nx-modal__panel--workspace",
          isDrawer ? "nx-modal__panel--drawer" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
      >
        <header className="nx-modal__head">
          <div className="nx-modal__titles">
            <h2 id={titleId}>{title}</h2>
            {description ? (
              <p id={descId} className="nx-modal__desc">
                {description}
              </p>
            ) : null}
          </div>
          <button
            ref={closeRef}
            type="button"
            className="nx-modal__close"
            aria-label="Close"
            data-testid="modal-close"
            onClick={onClose}
          >
            <span aria-hidden>×</span>
          </button>
        </header>
        <div className="nx-modal__body">{children}</div>
      </div>
    </div>
  );
}
