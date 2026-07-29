"use client";

import { FormEvent, useState, useTransition } from "react";
import Link from "next/link";
import { PrefsControls } from "@/components/PrefsControls";
import { usePrefs } from "@/components/PrefsProvider";
import { ApiError, requestPasswordReset } from "@/lib/api";

export default function ForgotPasswordPage() {
  const { t } = usePrefs();
  const [pending, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [debugUrl, setDebugUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        const result = await requestPasswordReset(email);
        setDebugUrl(result.debug_reset_url ?? null);
        setDone(true);
      } catch (err) {
        if (err instanceof ApiError) {
          if (err.status === 429) {
            setError(t.rateLimited);
            return;
          }
          setError(err.code ? `${err.message} (${err.code})` : err.message);
          return;
        }
        setError(t.forgotNetworkFail);
      }
    });
  }

  return (
    <main className="nx-login nx-login--solo">
      <section className="nx-auth-pane">
        <div className="nx-auth-block nx-rise">
          <div className="nx-auth-toolbar">
            <PrefsControls compact />
          </div>
          <p className="nx-auth-kicker">{t.loginKicker}</p>
          {done ? (
            <>
              <h1>{t.forgotDoneTitle}</h1>
              <p className="nx-lede">{t.forgotDoneBody}</p>
              {debugUrl ? (
                <p style={{ marginTop: "1rem" }}>
                  <a className="nx-text-link" href={debugUrl}>
                    {t.forgotDebugLink}
                  </a>
                </p>
              ) : null}
              <p style={{ marginTop: "1.4rem" }}>
                <Link className="nx-text-link" href="/">
                  {t.forgotBack}
                </Link>
              </p>
            </>
          ) : (
            <>
              <h1>{t.forgotTitle}</h1>
              <p className="nx-lede">{t.forgotLede}</p>
              <form className="nx-form" onSubmit={onSubmit} aria-busy={pending}>
                <div className="nx-field">
                  <label htmlFor="forgot-email">{t.emailLabel}</label>
                  <div className="nx-input-wrap">
                    <input
                      id="forgot-email"
                      type="email"
                      autoComplete="username"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t.emailPlaceholder}
                    />
                  </div>
                </div>
                {error ? (
                  <p className="nx-error" role="alert">
                    {error}
                  </p>
                ) : null}
                <button
                  className="nx-btn nx-btn-primary"
                  type="submit"
                  disabled={pending}
                >
                  {pending ? t.forgotSending : t.forgotSubmit}
                </button>
                <p className="nx-form-alt">
                  <Link className="nx-text-link" href="/">
                    {t.forgotBack}
                  </Link>
                </p>
              </form>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
