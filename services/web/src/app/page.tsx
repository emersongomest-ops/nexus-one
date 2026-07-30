"use client";

import { FormEvent, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PrefsControls } from "@/components/PrefsControls";
import { usePrefs } from "@/components/PrefsProvider";
import { ApiError, issueToken } from "@/lib/api";
import {
  getAccessToken,
  getTenantId,
  setAccessToken,
  setTenantId,
  setTenants,
} from "@/lib/session";

function BrandMesh() {
  return (
    <svg
      className="nx-brand-plane__mesh"
      viewBox="0 0 800 900"
      fill="none"
      aria-hidden
      preserveAspectRatio="xMidYMid slice"
    >
      <path
        className="nx-mesh-path nx-mesh-path--a"
        d="M80 160C180 120 260 220 340 200C440 176 470 80 560 96C650 112 690 190 760 150"
        stroke="var(--nx-signal)"
        strokeOpacity="0.35"
        strokeWidth="1.25"
        strokeDasharray="6 10"
      />
      <path
        className="nx-mesh-path nx-mesh-path--b"
        d="M40 420C150 380 210 510 330 490C460 466 500 340 620 360C710 376 760 450 790 430"
        stroke="var(--nx-brand-mesh)"
        strokeWidth="1.25"
        strokeDasharray="5 11"
      />
      <path
        className="nx-mesh-path nx-mesh-path--c"
        d="M60 700C170 640 250 760 370 730C490 700 540 600 660 620C730 632 770 690 800 680"
        stroke="var(--nx-signal)"
        strokeOpacity="0.22"
        strokeWidth="1.25"
        strokeDasharray="4 12"
      />
      {/* Nós sincronizados com o “fluxo” do pontilhado (atrasos em sequência). */}
      <circle className="nx-mesh-node nx-mesh-node--a" cx="180" cy="160" r="2.5" style={{ animationDelay: "0s" }} />
      <circle className="nx-mesh-node nx-mesh-node--a" cx="340" cy="200" r="4" style={{ animationDelay: "2.4s" }} />
      <circle className="nx-mesh-node nx-mesh-node--a" cx="560" cy="96" r="3" style={{ animationDelay: "4.8s" }} />
      <circle className="nx-mesh-node nx-mesh-node--b" cx="330" cy="490" r="3.5" style={{ animationDelay: "0.8s" }} />
      <circle className="nx-mesh-node nx-mesh-node--b" cx="620" cy="360" r="3" style={{ animationDelay: "3.6s" }} />
      <circle className="nx-mesh-node nx-mesh-node--c" cx="370" cy="730" r="4" style={{ animationDelay: "1.2s" }} />
    </svg>
  );
}

function EyeIcon({ open }: { open: boolean }) {
  if (open) {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden>
        <path
          d="M3 3l18 18"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M10.6 10.7a2.2 2.2 0 0 0 3 3"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M9.9 5.5A10.8 10.8 0 0 1 12 5.2c5.2 0 8.9 4.4 9.8 6-.4.7-1.2 1.8-2.5 2.9M6.1 6.2C4.4 7.5 3.3 9.1 2.2 11.2c.9 1.6 4.6 6 9.8 6 1.1 0 2.1-.2 3-.5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M2.2 12.2C3.1 10.6 6.8 6.2 12 6.2s8.9 4.4 9.8 6c-.9 1.6-4.6 6-9.8 6s-8.9-4.4-9.8-6Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12.2" r="2.6" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const { t } = usePrefs();
  const [pending, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = getAccessToken();
    const tenant = getTenantId();
    if (token && tenant) {
      startTransition(() => router.replace("/workspace"));
    }
  }, [router]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const form = event.currentTarget;
    const fd = new FormData(form);
    const nextEmail = String(fd.get("email") ?? "").trim();
    const nextPassword = String(fd.get("password") ?? "");
    setEmail(nextEmail);
    setPassword(nextPassword);

    startTransition(async () => {
      try {
        const { token, default_tenant_id, tenants } = await issueToken({
          email: nextEmail,
          password: nextPassword,
        });
        setAccessToken(token);
        setTenantId(default_tenant_id);
        setTenants(tenants);
        router.push("/workspace");
      } catch (err) {
        if (err instanceof ApiError) {
          if (err.status === 429) {
            setError(t.rateLimited);
            return;
          }
          setError(err.code ? `${err.message} (${err.code})` : err.message);
          return;
        }
        setError(t.networkAuthFail);
      }
    });
  }

  return (
    <main className="nx-login">
      <aside className="nx-brand-plane nx-fade" aria-label="Nexus One">
        <div className="nx-brand-plane__noise" />
        <div className="nx-brand-plane__glow" />
        <BrandMesh />
        <div className="nx-brand-inner">
          <div className="nx-wordmark nx-rise">
            <p className="nx-wordmark__name">
              Nexus <span>One</span>
            </p>
            <span className="nx-wordmark__rule" aria-hidden />
          </div>
          <div className="nx-brand-copy nx-rise" style={{ animationDelay: "57ms" }}>
            <p>{t.brandCopy}</p>
          </div>
          <p className="nx-brand-foot nx-fade" style={{ animationDelay: "114ms" }}>
            {t.brandFoot}
          </p>
        </div>
      </aside>

      <section className="nx-auth-pane">
        <div className="nx-auth-toolbar">
          <PrefsControls compact />
        </div>
        <div className="nx-auth-block nx-rise">
          <p className="nx-auth-kicker">{t.loginKicker}</p>
          <h1>{t.loginTitle}</h1>
          <p className="nx-lede">{t.loginLede}</p>

          <form className="nx-form" onSubmit={onSubmit} aria-busy={pending}>
            <div className="nx-field">
              <label htmlFor="email">{t.emailLabel}</label>
              <div className="nx-input-wrap">
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.emailPlaceholder}
                />
              </div>
            </div>
            <div className="nx-field">
              <div className="nx-label-row">
                <label htmlFor="password">{t.passwordLabel}</label>
                <Link className="nx-text-link" href="/forgot-password">
                  {t.forgotPassword}
                </Link>
              </div>
              <div className="nx-input-wrap">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.passwordPlaceholder}
                  style={{ paddingRight: "3rem" }}
                />
                <button
                  type="button"
                  className="nx-toggle-pass"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? t.hidePassword : t.showPassword}
                  aria-pressed={showPassword}
                >
                  <EyeIcon open={showPassword} />
                </button>
              </div>
            </div>

            {error ? (
              <p className="nx-error" role="alert">
                {error}
              </p>
            ) : null}

            <div className="nx-form-foot">
              <button className="nx-btn nx-btn-primary" type="submit" disabled={pending}>
                {pending ? t.signingIn : t.continue}
                {!pending ? (
                  <span className="nx-btn-primary__arrow" aria-hidden>
                    →
                  </span>
                ) : null}
              </button>
            </div>
          </form>
        </div>
      </section>
    </main>
  );
}
