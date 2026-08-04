import type { NextConfig } from "next";

/**
 * Security review P2 (2nd pass) — the CSP allowed `unsafe-eval` unconditionally (not needed by
 * a production Next.js build — only some dev-mode tooling wants it) and hardcoded `connect-src`
 * to plaintext `http://localhost:*`, which both weakens the anti-XSS barrier in prod and locks
 * a real deployment out of using its own hosts/HTTPS. `unsafe-inline` on script-src is NOT
 * removed here — that needs a nonce threaded through middleware + the root layout, which is a
 * larger, harder-to-verify-without-a-browser change; tracked as a follow-up, not silently
 * dropped. Given the Bearer token lives in sessionStorage, closing that gap remains the
 * highest-value next CSP step.
 */
const isProd = process.env.NODE_ENV === "production";

function connectSrcHosts(): string {
  const envUrls = [
    process.env.NEXT_PUBLIC_API_BASE,
    process.env.NEXT_PUBLIC_TICKET_INTELLIGENCE_BASE,
    process.env.NEXT_PUBLIC_BILLING_BASE,
    process.env.NEXT_PUBLIC_ANALYTICS_BASE,
    process.env.NEXT_PUBLIC_CX_BASE,
    process.env.NEXT_PUBLIC_KI_BASE,
    process.env.NEXT_PUBLIC_AI_GATEWAY_BASE,
    process.env.NEXT_PUBLIC_WF_BASE,
    process.env.NEXT_PUBLIC_NOTIFICATION_BASE,
  ].filter((v): v is string => Boolean(v && v.trim()));

  // Lab default: same set of local ports as before, so nothing breaks when these env vars
  // aren't set (docker-compose lab profile). A real deployment sets the NEXT_PUBLIC_*_BASE
  // vars to its actual https hosts and this list reflects that instead.
  const fallback = [8001, 8003, 8007, 8008, 8002, 8004, 8005, 8006, 8010].flatMap((port) => [
    `http://localhost:${port}`,
    `http://127.0.0.1:${port}`,
  ]);

  const hosts = envUrls.length > 0 ? envUrls : fallback;
  return hosts.join(" ");
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "no-referrer" },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob:",
              `connect-src 'self' ${connectSrcHosts()} ws: wss:`,
              "frame-ancestors 'none'",
              "base-uri 'self'",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
