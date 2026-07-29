"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type Echo from "laravel-echo";
import { DashboardPanel } from "@/components/DashboardPanel";
import { PrefsControls } from "@/components/PrefsControls";
import { usePrefs } from "@/components/PrefsProvider";
import { ApiError, fetchMe } from "@/lib/api";
import { createEchoClient, tenantChannel } from "@/lib/echo";
import {
  clearSession,
  getAccessToken,
  getTenantId,
} from "@/lib/session";

type Me = { tenant_id: string; user_id: number; service: string };
type Tab = "dashboard" | "session";

export default function WorkspacePage() {
  const router = useRouter();
  const { t } = usePrefs();
  const [pending, startTransition] = useTransition();
  const [tab, setTab] = useState<Tab>("dashboard");
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [roomStatus, setRoomStatus] = useState("idle");
  const [roomOk, setRoomOk] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const leave = useCallback(() => {
    clearSession();
    startTransition(() => router.replace("/"));
  }, [router]);

  const copyValue = useCallback(async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      window.setTimeout(() => setCopied(null), 1330);
    } catch {
      setCopied(null);
    }
  }, []);

  useEffect(() => {
    const token = getAccessToken();
    const tenantId = getTenantId();
    if (!token || !tenantId) {
      router.replace("/");
      return;
    }

    let cancelled = false;
    let echo: Echo<"reverb"> | null = null;

    (async () => {
      try {
        const profile = await fetchMe({ token, tenantId });
        if (cancelled) return;
        setMe(profile);

        if (!process.env.NEXT_PUBLIC_REVERB_KEY) {
          setRoomStatus("API ok · Reverb key ausente");
          setRoomOk(false);
          return;
        }

        echo = createEchoClient({ accessToken: token });
        setRoomStatus("conectando…");

        const channel = echo.join(tenantChannel(tenantId));
        channel
          .here(() => {
            if (!cancelled) {
              setRoomStatus("presente");
              setRoomOk(true);
            }
          })
          .error((err: unknown) => {
            if (!cancelled) {
              setRoomOk(false);
              setRoomStatus(
                `falha: ${err instanceof Error ? err.message : "auth/ws"}`,
              );
            }
          });
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError) {
          setError(err.code ? `${err.message} (${err.code})` : err.message);
          if (err.status === 401 || err.status === 403) {
            clearSession();
          }
          return;
        }
        setError("Falha ao carregar workspace.");
      }
    })();

    return () => {
      cancelled = true;
      echo?.disconnect();
    };
  }, [router]);

  return (
    <div className="nx-shell nx-fade">
      <header className="nx-topbar">
        <div className="nx-topbar-left">
          <p className="nx-topbar-brand">
            <span className="nx-topbar-brand__mark" aria-hidden />
            Nexus One
          </p>
          <nav className="nx-nav" aria-label="Workspace">
            <button
              type="button"
              className="nx-nav__item"
              data-active={tab === "dashboard"}
              onClick={() => setTab("dashboard")}
            >
              {t.navDashboard}
            </button>
            <button
              type="button"
              className="nx-nav__item"
              data-active={tab === "session"}
              onClick={() => setTab("session")}
            >
              {t.navSession}
            </button>
          </nav>
        </div>
        <div className="nx-topbar-actions">
          <PrefsControls compact />
          <p className="nx-room-status" data-ok={roomOk}>
            {roomOk ? t.roomOnline : t.roomIdle} {roomStatus}
          </p>
          <button
            type="button"
            className="nx-btn nx-btn-ghost"
            onClick={leave}
            disabled={pending}
          >
            {t.leave}
          </button>
        </div>
      </header>

      <main className="nx-main nx-main--wide nx-rise">
        {tab === "dashboard" ? <DashboardPanel /> : null}

        {tab === "session" ? (
          <>
            <h1>{t.workspaceTitle}</h1>
            <p className="nx-lede">{t.workspaceLede}</p>

            {error ? (
              <p className="nx-error" role="alert" style={{ marginTop: "1.25rem" }}>
                {error}
              </p>
            ) : null}

            {me ? (
              <dl className="nx-metrics">
                <div className="nx-metric">
                  <dt>Tenant</dt>
                  <dd>{me.tenant_id}</dd>
                  <button
                    type="button"
                    className="nx-copy"
                    onClick={() => copyValue("tenant", me.tenant_id)}
                  >
                    {copied === "tenant" ? t.copied : t.copy}
                  </button>
                </div>
                <div className="nx-metric">
                  <dt>User</dt>
                  <dd>{me.user_id}</dd>
                  <button
                    type="button"
                    className="nx-copy"
                    onClick={() => copyValue("user", String(me.user_id))}
                  >
                    {copied === "user" ? t.copied : t.copy}
                  </button>
                </div>
                <div className="nx-metric">
                  <dt>Service</dt>
                  <dd data-plain="true">{me.service}</dd>
                  <span />
                </div>
                <div className="nx-metric">
                  <dt>Realtime</dt>
                  <dd data-plain="true">{roomStatus}</dd>
                  <span />
                </div>
              </dl>
            ) : !error ? (
              <p className="nx-loading">{t.loadingContext}</p>
            ) : null}
          </>
        ) : null}
      </main>
    </div>
  );
}
