"use client";

import {
  FormEvent,
  Suspense,
  useEffect,
  useMemo,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PrefsControls } from "@/components/PrefsControls";
import { usePrefs } from "@/components/PrefsProvider";
import { ApiError, resetPassword } from "@/lib/api";

function ResetPasswordForm() {
  const { t } = usePrefs();
  const params = useSearchParams();
  const token = useMemo(() => params.get("token") ?? "", [params]);
  const emailFromLink = useMemo(() => params.get("email") ?? "", [params]);
  const [pending, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (emailFromLink) setEmail(emailFromLink);
  }, [emailFromLink]);

  const missing = !token || !emailFromLink;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        await resetPassword({
          email,
          token,
          password,
          passwordConfirmation,
        });
        setDone(true);
      } catch (err) {
        if (err instanceof ApiError) {
          if (err.status === 429 || err.code === "RESET_THROTTLED") {
            setError(t.rateLimited);
            return;
          }
          if (err.code === "INVALID_RESET_TOKEN") {
            setError(t.resetInvalidToken);
            return;
          }
          setError(err.code ? `${err.message} (${err.code})` : err.message);
          return;
        }
        setError(t.resetNetworkFail);
      }
    });
  }

  return (
    <>
      <p className="nx-auth-kicker">{t.loginKicker}</p>
      {missing ? (
        <>
          <h1>{t.resetTitle}</h1>
          <p className="nx-lede">{t.resetMissingParams}</p>
          <p style={{ marginTop: "1.4rem" }}>
            <Link className="nx-text-link" href="/forgot-password">
              {t.forgotPassword}
            </Link>
          </p>
        </>
      ) : done ? (
        <>
          <h1>{t.resetDoneTitle}</h1>
          <p className="nx-lede">{t.resetDoneBody}</p>
          <p style={{ marginTop: "1.4rem" }}>
            <Link className="nx-text-link" href="/">
              {t.forgotBack}
            </Link>
          </p>
        </>
      ) : (
        <>
          <h1>{t.resetTitle}</h1>
          <p className="nx-lede">{t.resetLede}</p>
          <form className="nx-form" onSubmit={onSubmit} aria-busy={pending}>
            <div className="nx-field">
              <label htmlFor="reset-email">{t.emailLabel}</label>
              <div className="nx-input-wrap">
                <input
                  id="reset-email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>
            <div className="nx-field">
              <label htmlFor="reset-password">{t.passwordLabel}</label>
              <div className="nx-input-wrap">
                <input
                  id="reset-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>
            <div className="nx-field">
              <label htmlFor="reset-password-confirm">{t.resetConfirmLabel}</label>
              <div className="nx-input-wrap">
                <input
                  id="reset-password-confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={passwordConfirmation}
                  onChange={(e) => setPasswordConfirmation(e.target.value)}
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
              {pending ? t.resetSubmitting : t.resetSubmit}
            </button>
          </form>
        </>
      )}
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="nx-login nx-login--solo">
      <section className="nx-auth-pane">
        <div className="nx-auth-block nx-rise">
          <div className="nx-auth-toolbar">
            <PrefsControls compact />
          </div>
          <Suspense fallback={<p className="nx-loading">…</p>}>
            <ResetPasswordForm />
          </Suspense>
        </div>
      </section>
    </main>
  );
}
