"use client";

import { FormEvent, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ApiError, issueToken } from "@/lib/api";
import {
  getAccessToken,
  getTenantId,
  setAccessToken,
  setTenantId,
} from "@/lib/session";

export default function LoginPage() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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

    startTransition(async () => {
      try {
        const { token, default_tenant_id } = await issueToken({ email, password });
        setAccessToken(token);
        setTenantId(default_tenant_id);
        router.push("/workspace");
      } catch (err) {
        if (err instanceof ApiError) {
          setError(err.code ? `${err.message} (${err.code})` : err.message);
          return;
        }
        setError("Falha de rede ao autenticar.");
      }
    });
  }

  return (
    <main className="nx-login">
      <aside className="nx-brand-plane nx-shear" aria-label="Marca Nexus One">
        <div className="nx-brand-inner">
          <p className="nx-mark">Nexus One</p>
          <div className="nx-brand-copy nx-rise">
            <p>
              Operação de customer success, CRM e rooms em tempo real —
              guiada por regras de negócio, não por CRUD.
            </p>
          </div>
          <div className="nx-brand-meta nx-fade">
            <span>Multi-tenant</span>
            <span>ABAC</span>
            <span>Realtime rooms</span>
          </div>
        </div>
      </aside>

      <section className="nx-auth-pane">
        <div className="nx-auth-block nx-rise">
          <h1>Entrar</h1>
          <p className="nx-lede">
            Use o email da conta. O workspace do tenant é resolvido pela
            membership — sem IDs manuais.
          </p>

          <form className="nx-form" onSubmit={onSubmit} aria-busy={pending}>
            <div className="nx-field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="nx-field">
              <label htmlFor="password">Senha</label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {error ? (
              <p className="nx-error" role="alert">
                {error}
              </p>
            ) : null}

            <button className="nx-btn nx-btn-primary" type="submit" disabled={pending}>
              {pending ? "Autenticando…" : "Continuar ao workspace"}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
